import type { IHookFunctions, IWebhookFunctions } from 'n8n-workflow';
import { WameTrigger } from '../nodes/WameTrigger/WameTrigger.node';
import metaText from './fixtures/meta-text.json';
import metaGroupEcho from './fixtures/meta-group-echo.json';
import metaStatus from './fixtures/meta-status.json';
import metaPresence from './fixtures/meta-presence.json';
import nativeLidImage from './fixtures/native-lid-image.json';

const N8N = 'https://n8n.test/webhook/abc';
const existing = {
	allowWebhook: true,
	allowNumber: 'all',
	webhookFormat: 'native',
	webhookMessage: 'https://crm.test/in',
	webhookFlowResponse: 'https://crm.test/flows',
};

function hookContext(getResponse: unknown, params: Record<string, unknown> = {}) {
	const staticData: Record<string, unknown> = {};
	const http = jest.fn(async (_cred: string, opts: { method: string; body?: Record<string, unknown> }) =>
		opts.method === 'GET' ? getResponse : { status: 200 },
	);
	const all: Record<string, unknown> = { events: ['webhookMessage'], ...params };
	const ctx = {
		getNodeWebhookUrl: () => N8N,
		getWorkflowStaticData: () => staticData,
		getNodeParameter: (name: string, fallback?: unknown) => (name in all ? all[name] : fallback),
		getCredentials: async () => ({ server: 'https://s.test/', apiKey: 'K', apiToken: '' }),
		getNode: () => ({ id: '1', name: 'WAME Trigger', type: '@wame-api/n8n-nodes-wame.wameTrigger', typeVersion: 1, position: [0, 0], parameters: {} }),
		helpers: { httpRequestWithAuthentication: http },
	};
	return { ctx: ctx as unknown as IHookFunctions, http, staticData };
}

const hooks = () => new WameTrigger().webhookMethods.default;

describe('WameTrigger lifecycle', () => {
	it('reads the current config, then writes it back with only its events changed', async () => {
		const { ctx, http, staticData } = hookContext({ status: 200, instance: { webhook: existing } });
		await expect(hooks().create.call(ctx)).resolves.toBe(true);

		expect(http.mock.calls[0][1]).toEqual({ method: 'GET', url: 'https://s.test/K/instance', json: true });
		expect(http.mock.calls[1][1]).toEqual({
			method: 'PUT',
			url: 'https://s.test/K/instance',
			body: { ...existing, webhookMessage: N8N },
			json: true,
		});
		expect(staticData.previous).toEqual({ webhookMessage: 'https://crm.test/in' });
	});

	it('keeps the stored previous values when create runs again before delete', async () => {
		const { ctx, staticData } = hookContext({ status: 200, instance: { webhook: { ...existing, webhookMessage: N8N } } });
		staticData.previous = { webhookMessage: 'https://crm.test/in' };
		await hooks().create.call(ctx);
		expect(staticData.previous).toEqual({ webhookMessage: 'https://crm.test/in' });
	});

	it('does not resurrect a stale stored value when the field no longer points to n8n', async () => {
		const { ctx, staticData } = hookContext({
			status: 200,
			instance: { webhook: { ...existing, webhookMessage: 'https://new-crm.test/in' } },
		});
		staticData.previous = { webhookMessage: 'https://crm.test/in' };
		await hooks().create.call(ctx);
		expect(staticData.previous).toEqual({ webhookMessage: 'https://new-crm.test/in' });
	});

	it('turns webhooks back off on delete when they were off before activation', async () => {
		const off = hookContext({ status: 200, instance: { webhook: { ...existing, allowWebhook: false } } });
		await hooks().create.call(off.ctx);
		expect(off.staticData.allowWebhook).toBe(false);

		const on = hookContext({ status: 200, instance: { webhook: { ...existing, webhookMessage: N8N } } });
		on.staticData.previous = { webhookMessage: 'https://crm.test/in' };
		on.staticData.allowWebhook = false;
		await hooks().delete.call(on.ctx);
		expect(on.http.mock.calls[1][1].body?.allowWebhook).toBe(false);
		expect(on.staticData.allowWebhook).toBeUndefined();
	});

	it('refuses to write when the instance does not return its webhook config', async () => {
		const { ctx, http } = hookContext({ status: 200, instance: {} });
		await expect(hooks().create.call(ctx)).rejects.toThrow('Could not read the current webhook configuration');
		expect(http).toHaveBeenCalledTimes(1);
	});

	it('reports existing registration only when every chosen event points to n8n', async () => {
		const registered = hookContext({ status: 200, instance: { webhook: { ...existing, webhookMessage: N8N } } });
		await expect(hooks().checkExists.call(registered.ctx)).resolves.toBe(true);
		const other = hookContext({ status: 200, instance: { webhook: existing } });
		await expect(hooks().checkExists.call(other.ctx)).resolves.toBe(false);
	});

	it('restores the previous values on delete and forgets them', async () => {
		const { ctx, http, staticData } = hookContext({
			status: 200,
			instance: { webhook: { ...existing, webhookMessage: N8N } },
		});
		staticData.previous = { webhookMessage: 'https://crm.test/in' };
		await expect(hooks().delete.call(ctx)).resolves.toBe(true);
		expect(http.mock.calls[1][1]).toEqual({
			method: 'PUT',
			url: 'https://s.test/K/instance',
			body: existing,
			json: true,
		});
		expect(staticData.previous).toBeUndefined();
	});

	it('does not write on delete when it has nothing to restore', async () => {
		const { ctx, http } = hookContext({ status: 200, instance: { webhook: existing } });
		await expect(hooks().delete.call(ctx)).resolves.toBe(true);
		expect(http).not.toHaveBeenCalled();
	});
});

function webhookContext(body: unknown, params: Record<string, unknown>, apiKey = 'K') {
	return {
		getBodyData: () => body,
		getCredentials: async () => ({ server: 'https://s.test/', apiKey, apiToken: '' }),
		getNodeParameter: (name: string, fallback?: unknown) => (name in params ? params[name] : fallback),
	} as unknown as IWebhookFunctions;
}

describe('WameTrigger webhook()', () => {
	it('emits simplified fields plus the raw body', async () => {
		const out = await new WameTrigger().webhook.call(webhookContext(metaText, { simplify: true, ignoreFromMe: false }));
		expect(out.workflowData?.[0][0].json).toMatchObject({ from: '5511999999999', text: 'Oi, quero um orçamento', raw: metaText });
	});

	it('emits the raw body untouched when simplify is off', async () => {
		const out = await new WameTrigger().webhook.call(webhookContext(metaText, { simplify: false, ignoreFromMe: false }));
		expect(out.workflowData).toEqual([[{ json: metaText }]]);
	});

	it('emits delivery statuses only when they are included', async () => {
		const out = await new WameTrigger().webhook.call(
			webhookContext(metaStatus, { simplify: true, ignoreFromMe: false, include: ['message', 'status'] }),
		);
		expect(out.workflowData).toEqual([[{ json: { raw: metaStatus } }]]);
	});

	it('only emits messages by default, skipping typing and delivery statuses', async () => {
		const status = await new WameTrigger().webhook.call(webhookContext(metaStatus, { simplify: true }));
		const typing = await new WameTrigger().webhook.call(webhookContext(metaPresence, { simplify: true }));
		const message = await new WameTrigger().webhook.call(webhookContext(metaText, { simplify: true }));
		expect(status.workflowData).toBeUndefined();
		expect(typing.workflowData).toBeUndefined();
		expect(message.workflowData).toHaveLength(1);
	});

	it('emits only typing when only typing is included, with ready-to-use fields', async () => {
		const typing = await new WameTrigger().webhook.call(webhookContext(metaPresence, { simplify: true, include: ['typing'] }));
		const message = await new WameTrigger().webhook.call(webhookContext(metaText, { simplify: true, include: ['typing'] }));
		expect(typing.workflowData?.[0][0].json).toEqual({
			provider: 'whatsapp',
			instance: 'K',
			from: '5511999999999',
			presence: 'composing',
			isGroup: false,
			raw: metaPresence,
		});
		expect(message.workflowData).toBeUndefined();
	});

	it('hides the instance key in the simplified fields and in the raw body', async () => {
		const key = 'key-teste-1';
		const body = JSON.parse(JSON.stringify(metaText).split('"K"').join(`"${key}"`));
		const out = await new WameTrigger().webhook.call(webhookContext(body, { simplify: true }, key));
		const json = JSON.stringify(out.workflowData);
		expect(json).not.toContain(key);
		expect(out.workflowData?.[0][0].json).toMatchObject({ instance: '…te-1', raw: { instance: '…te-1' } });
	});

	it('emits only the message types chosen, and every type when none is chosen', async () => {
		const run = (body: unknown, messageTypes?: string[]) =>
			new WameTrigger().webhook.call(webhookContext(body, { simplify: true, ...(messageTypes ? { messageTypes } : {}) }));
		expect((await run(metaText, ['audio'])).workflowData).toBeUndefined();
		expect((await run(nativeLidImage, ['audio'])).workflowData).toBeUndefined();
		expect((await run(metaText, ['text', 'audio'])).workflowData).toHaveLength(1);
		expect((await run(nativeLidImage, ['image'])).workflowData).toHaveLength(1);
		expect((await run(nativeLidImage, [])).workflowData).toHaveLength(1);
		expect((await run(nativeLidImage)).workflowData).toHaveLength(1);
	});

	it('applies the type filter only to messages, not to typing or statuses', async () => {
		const typing = await new WameTrigger().webhook.call(
			webhookContext(metaPresence, { simplify: true, include: ['typing'], messageTypes: ['text'] }),
		);
		expect(typing.workflowData).toHaveLength(1);
	});

	it('never filters connection or QR code events', async () => {
		const connection = { instance: 'K', type: 'connection', data: { connection: 'open' } };
		const out = await new WameTrigger().webhook.call(webhookContext(connection, { simplify: true, include: ['typing'] }));
		expect(out.workflowData).toEqual([[{ json: { raw: connection } }]]);
	});

	it('skips messages sent by the instance itself when asked to', async () => {
		const out = await new WameTrigger().webhook.call(webhookContext(metaGroupEcho, { simplify: true, ignoreFromMe: true }));
		expect(out.workflowData).toBeUndefined();
	});
});

describe('WameTrigger description', () => {
	it('is a trigger with no inputs and one POST webhook', () => {
		const d = new WameTrigger().description;
		expect(d.name).toBe('wameTrigger');
		expect(d.inputs).toEqual([]);
		expect(d.webhooks).toEqual([{ name: 'default', httpMethod: 'POST', responseMode: 'onReceived', path: 'webhook' }]);
	});
});
