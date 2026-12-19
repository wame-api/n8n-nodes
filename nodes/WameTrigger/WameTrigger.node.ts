import {
	NodeApiError,
	NodeConnectionTypes,
	NodeOperationError,
	type IDataObject,
	type IHookFunctions,
	type IHttpRequestOptions,
	type INodeType,
	type INodeTypeDescription,
	type IWebhookFunctions,
	type IWebhookResponseData,
	type JsonObject,
} from 'n8n-workflow';
import { redactKey } from '../Wame/redact';
import { apiErrorMessage, baseUrl } from '../Wame/transport';
import { eventCategory, messageKind, simplifyPresence, type EventCategory, type MessageKind } from './eventCategory';
import { simplifyEvent } from './simplify';
import {
	isRegistered,
	mergeWebhook,
	restoreWebhook,
	type PreviousValues,
	type WebhookConfig,
	type WebhookEvent,
} from './webhookConfig';

async function call(
	ctx: IHookFunctions,
	method: 'GET' | 'PUT',
	body?: WebhookConfig,
): Promise<IDataObject> {
	const credentials = await ctx.getCredentials('wameApi');
	const options: IHttpRequestOptions = {
		method,
		url: `${baseUrl(String(credentials.server), String(credentials.apiKey))}/instance`,
		json: true,
	};
	if (body) options.body = body;
	try {
		return (await ctx.helpers.httpRequestWithAuthentication.call(ctx, 'wameApi', options)) as IDataObject;
	} catch (error) {
		throw new NodeApiError(ctx.getNode(), error as JsonObject, { message: apiErrorMessage(error) });
	}
}

async function currentConfig(ctx: IHookFunctions): Promise<WebhookConfig | undefined> {
	const response = await call(ctx, 'GET');
	const webhook = (response.instance as IDataObject | undefined)?.webhook;
	return webhook && typeof webhook === 'object' ? (webhook as WebhookConfig) : undefined;
}

export class WameTrigger implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'WAME Trigger',
		name: 'wameTrigger',
		icon: { light: 'file:wame.svg', dark: 'file:wame.dark.svg' },
		group: ['trigger'],
		version: 1,
		subtitle: '={{$parameter["events"].join(", ")}}',
		description: 'Starts the workflow when a WhatsApp, Instagram, Messenger or Telegram event arrives through WAME',
		defaults: { name: 'WAME Trigger' },
		inputs: [],
		outputs: [NodeConnectionTypes.Main],
		credentials: [{ name: 'wameApi', required: true }],
		webhooks: [{ name: 'default', httpMethod: 'POST', responseMode: 'onReceived', path: 'webhook' }],
		properties: [
			{
				displayName:
					'Activating this workflow points the selected events of the instance to n8n. Other webhook settings are kept, and deactivating restores what was there before.',
				name: 'notice',
				type: 'notice',
				default: '',
			},
			{
				displayName: 'Events',
				name: 'events',
				type: 'multiOptions',
				required: true,
				options: [
					{ name: 'Connection Changed', value: 'webhookConnection' },
					{ name: 'Group Update', value: 'webhookGroup' },
					{ name: 'Message Received', value: 'webhookMessage' },
					{
						name: 'Message Sent From the Phone',
						value: 'webhookMessageFromMe',
						description: 'Messages your team sends from the phone or WhatsApp Web',
					},
					{ name: 'QR Code Updated', value: 'webhookQrCode' },
				],
				default: ['webhookMessage'],
			},
			{
				displayName: 'Message Events to Include',
				name: 'include',
				type: 'multiOptions',
				options: [
					{
						name: 'Calls, Edits, Reactions and Deletions',
						value: 'update',
					},
					{
						name: 'Delivery and Read Status',
						value: 'status',
						description: 'Sent, delivered, read and failed',
					},
					{
						name: 'Messages',
						value: 'message',
						description: 'Text, media, buttons, lists and locations',
					},
					{
						name: 'Typing and Recording',
						value: 'typing',
						description: 'When the contact is typing or recording audio',
					},
				],
				default: ['message'],
				description:
					'Which of the events that arrive with Message Received or Message Sent From the Phone start the workflow. Connection, QR code and group events are not filtered.',
			},
			{
				displayName: 'Message Types',
				name: 'messageTypes',
				type: 'multiOptions',
				options: [
					{ name: 'Audio', value: 'audio', description: 'Audio files and voice notes' },
					{ name: 'Button and List Replies', value: 'reply' },
					{ name: 'Contact', value: 'contact' },
					{ name: 'Document', value: 'document' },
					{ name: 'Image', value: 'image' },
					{ name: 'Location', value: 'location' },
					{ name: 'Other', value: 'other', description: 'Polls and any type not listed here' },
					{ name: 'Reaction', value: 'reaction' },
					{ name: 'Sticker', value: 'sticker' },
					{ name: 'Text', value: 'text' },
					{ name: 'Video', value: 'video' },
				],
				default: [],
				description:
					'Which kinds of message start the workflow. Leave empty to receive every kind. Only applies to Messages.',
			},
			{
				displayName: 'Simplify',
				name: 'simplify',
				type: 'boolean',
				default: true,
				description:
					'Whether to add ready-to-use fields (from, name, text, type, messageId, fromMe, isGroup) next to the raw event',
			},
			{
				displayName: 'Ignore Messages Sent by Me',
				name: 'ignoreFromMe',
				type: 'boolean',
				default: false,
				description: 'Whether to skip messages sent by this instance, so a bot does not answer itself',
			},
		],
	};

	webhookMethods = {
		default: {
			async checkExists(this: IHookFunctions): Promise<boolean> {
				const events = this.getNodeParameter('events', []) as WebhookEvent[];
				return isRegistered(await currentConfig(this), events, this.getNodeWebhookUrl('default') as string);
			},

			async create(this: IHookFunctions): Promise<boolean> {
				const events = this.getNodeParameter('events', []) as WebhookEvent[];
				const url = this.getNodeWebhookUrl('default') as string;
				const staticData = this.getWorkflowStaticData('node');
				const current = await currentConfig(this);
				let merged;
				try {
					merged = mergeWebhook(current, events, url, (staticData.previous as PreviousValues) ?? {});
				} catch (error) {
					throw new NodeOperationError(this.getNode(), error as Error);
				}
				await call(this, 'PUT', merged.next);
				staticData.previous = merged.previous;
				if (staticData.allowWebhook === undefined) staticData.allowWebhook = merged.previousAllow;
				return true;
			},

			async delete(this: IHookFunctions): Promise<boolean> {
				const staticData = this.getWorkflowStaticData('node');
				const previous = staticData.previous as PreviousValues | undefined;
				if (!previous) return true;
				const current = await currentConfig(this);
				if (current) {
					const url = this.getNodeWebhookUrl('default') as string;
					await call(this, 'PUT', restoreWebhook(current, previous, url, staticData.allowWebhook as boolean | undefined));
				}
				delete staticData.previous;
				delete staticData.allowWebhook;
				return true;
			},
		},
	};

	async webhook(this: IWebhookFunctions): Promise<IWebhookResponseData> {
		const credentials = await this.getCredentials('wameApi');
		const body = redactKey(this.getBodyData() as IDataObject, String(credentials.apiKey));
		const simplify = this.getNodeParameter('simplify', true) as boolean;
		const ignoreFromMe = this.getNodeParameter('ignoreFromMe', false) as boolean;
		const include = this.getNodeParameter('include', ['message']) as EventCategory[];
		const category = eventCategory(body);
		if (category && !include.includes(category)) return {};

		const simple = simplifyEvent(body);
		if (ignoreFromMe && simple?.fromMe) return {};
		const messageTypes = this.getNodeParameter('messageTypes', []) as MessageKind[];
		if (category === 'message' && simple && messageTypes.length && !messageTypes.includes(messageKind(simple.type))) {
			return {};
		}
		if (!simplify) return { workflowData: [[{ json: body }]] };
		const ready = simple ?? simplifyPresence(body);
		return { workflowData: [[{ json: ready ? { ...ready, raw: body } : { raw: body } }]] };
	}
}
