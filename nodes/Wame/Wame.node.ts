import {
	NodeApiError,
	NodeConnectionTypes,
	NodeOperationError,
	type IDataObject,
	type IExecuteFunctions,
	type IHttpRequestOptions,
	type INodeExecutionData,
	type INodeType,
	type INodeTypeDescription,
	type JsonObject,
} from 'n8n-workflow';
import { fieldProperties, operationProperties, PARAMS, resourceProperty } from './descriptions';
import { buildRequest } from './request';
import { redactKey } from './redact';
import { apiErrorMessage, baseUrl, originalError } from './transport';

/**
 * Nó programático, e não declarativo: a key vai no caminho da URL e os campos de botão e
 * lista chegam do n8n como fixedCollection aninhada (`buttons.button[]`,
 * `sections.section[].rows.row[]`), que `buildRequest` recebe já desembrulhada.
 */
export class Wame implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'WAME',
		name: 'wame',
		icon: { light: 'file:wame.svg', dark: 'file:wame.dark.svg' },
		group: ['output'],
		version: 1,
		subtitle: '={{$parameter["operation"] + ": " + $parameter["resource"]}}',
		description: 'Send WhatsApp, Instagram, Messenger and Telegram messages with the WAME API',
		defaults: { name: 'WAME' },
		usableAsTool: true,
		inputs: [NodeConnectionTypes.Main],
		outputs: [NodeConnectionTypes.Main],
		credentials: [{ name: 'wameApi', required: true }],
		properties: [resourceProperty, ...operationProperties, ...fieldProperties],
	};

	async execute(this: IExecuteFunctions): Promise<INodeExecutionData[][]> {
		const items = this.getInputData();
		const returnData: INodeExecutionData[] = [];
		const credentials = await this.getCredentials('wameApi');
		const base = baseUrl(String(credentials.server), String(credentials.apiKey));

		for (let i = 0; i < items.length; i++) {
			// Distingue falha da API (NodeApiError, com a mensagem que a API devolveu) de erro de
			// configuração do nó (NodeOperationError), sem relançar o erro cru.
			let calling = false;
			try {
				const resource = this.getNodeParameter('resource', i) as string;
				const operation = this.getNodeParameter('operation', i) as string;
				const names = PARAMS[`${resource}/${operation}`];
				if (!names) {
					throw new NodeOperationError(this.getNode(), `Unsupported operation: ${resource}/${operation}`, {
						itemIndex: i,
					});
				}

				const params: IDataObject = {};
				for (const name of names) params[name] = this.getNodeParameter(name, i, '');
				params.buttons = unwrap(params.buttons, 'button');
				params.sections = unwrap(params.sections, 'section').map((s) => ({
					...s,
					rows: unwrap(s.rows, 'row'),
				}));

				const req = buildRequest(resource, operation, params);
				const options: IHttpRequestOptions = { method: req.method, url: `${base}${req.path}`, json: true };
				if (req.body) options.body = req.body;
				if (req.qs) options.qs = req.qs;

				calling = true;
				const response: unknown = await this.helpers.httpRequestWithAuthentication.call(this, 'wameApi', options);
				calling = false;

				const json = redactKey(
					response !== null && typeof response === 'object' && !Array.isArray(response)
						? (response as IDataObject)
						: { result: response as IDataObject[keyof IDataObject] },
					String(credentials.apiKey),
				);
				const item: INodeExecutionData = { json, pairedItem: { item: i } };
				// O QR vem como data URL; como binário o n8n mostra a imagem no botão View do Output.
				const png = resource === 'instance' && operation === 'getQr' ? pngFromDataUrl(json.qrcode) : undefined;
				if (png) item.binary = { qrcode: await this.helpers.prepareBinaryData(png, 'qrcode.png', 'image/png') };
				returnData.push(item);
			} catch (error) {
				const message = calling ? apiErrorMessage(error) : (error as Error).message;
				if (this.continueOnFail()) {
					returnData.push({ json: { error: message }, pairedItem: { item: i } });
					continue;
				}
				// `new NodeApiError(node, umNodeApiError, opts)` devolve o MESMO objeto e ignora as
				// opções; por isso reconstrói a partir do erro original.
				if (calling) {
					throw new NodeApiError(this.getNode(), originalError(error) as JsonObject, { itemIndex: i, message });
				}
				throw new NodeOperationError(this.getNode(), error as Error, { itemIndex: i });
			}
		}

		return [returnData];
	}
}

/** `data:image/png;base64,...` → bytes do PNG; qualquer outra coisa → undefined. */
function pngFromDataUrl(value: unknown): Buffer | undefined {
	const prefix = 'data:image/png;base64,';
	if (typeof value !== 'string' || !value.startsWith(prefix)) return undefined;
	return Buffer.from(value.slice(prefix.length), 'base64');
}

/** `{ button: [...] }` → `[...]`; ausente ou vazio → `[]`. */
function unwrap(value: unknown, key: string): IDataObject[] {
	if (!value || typeof value !== 'object') return [];
	const list = (value as IDataObject)[key];
	return Array.isArray(list) ? (list as IDataObject[]) : [];
}
