import { NodeApiError, type IExecuteFunctions, type INode } from 'n8n-workflow';
import { Wame } from '../nodes/Wame/Wame.node';

type Item = Record<string, unknown>;

function fakeContext(items: Item[], opts: { response?: unknown; error?: unknown; continueOnFail?: boolean; apiKey?: string } = {}) {
	const http = jest.fn();
	if (opts.error) http.mockRejectedValue(opts.error);
	else http.mockResolvedValue(opts.response ?? { status: 200 });
	const ctx = {
		getInputData: () => items.map(() => ({ json: {} })),
		getNodeParameter: (name: string, i: number, fallback?: unknown) =>
			name in items[i] ? items[i][name] : fallback,
		getCredentials: async () => ({ server: 'https://s.test/', apiKey: opts.apiKey ?? 'K', apiToken: '' }),
		getNode: () => ({ id: '1', name: 'WAME', type: '@wame-api/n8n-nodes-wame.wame', typeVersion: 1, position: [0, 0], parameters: {} }),
		continueOnFail: () => Boolean(opts.continueOnFail),
		helpers: {
			httpRequestWithAuthentication: http,
			prepareBinaryData: jest.fn(async (data: Buffer, fileName?: string, mimeType?: string) => ({
				data: data.toString('base64'),
				fileName,
				mimeType,
			})),
		},
	};
	return { ctx: ctx as unknown as IExecuteFunctions, http };
}

const textItem = { resource: 'message', operation: 'sendText', provider: 'whatsapp', to: '5511999999999', text: 'oi' };

describe('Wame node', () => {
	it('is usable as an AI tool', () => {
		expect(new Wame().description.usableAsTool).toBe(true);
	});

	it('sends a text through the authenticated helper with the key in the path', async () => {
		const { ctx, http } = fakeContext([textItem], { response: { status: 200, messageId: 'X' } });
		const out = await new Wame().execute.call(ctx);
		expect(http).toHaveBeenCalledWith('wameApi', {
			method: 'POST',
			url: 'https://s.test/K/message/text',
			body: { to: '5511999999999', text: 'oi' },
			json: true,
		});
		expect(out).toEqual([[{ json: { status: 200, messageId: 'X' }, pairedItem: { item: 0 } }]]);
	});

	it('maps button and list collections from the UI shape', async () => {
		const { ctx, http } = fakeContext([
			{
				resource: 'message',
				operation: 'sendButtons',
				provider: 'whatsapp',
				to: '5511999999999',
				header: 'H',
				text: 'T',
				footer: '',
				buttons: { button: [{ id: 'a', text: 'A' }] },
			},
			{
				resource: 'message',
				operation: 'sendList',
				provider: 'whatsapp',
				to: '5511999999999',
				buttonText: 'Ver',
				text: 'Menu',
				title: '',
				footer: '',
				sections: { section: [{ title: 'S', rows: { row: [{ rowId: 'r', title: 'R', description: '' }] } }] },
			},
		]);
		await new Wame().execute.call(ctx);
		expect(http.mock.calls[0][1].body.buttons).toEqual([{ type: 'quick_reply', id: 'a', text: 'A' }]);
		expect(http.mock.calls[1][1].body.sections).toEqual([{ title: 'S', rows: [{ rowId: 'r', title: 'R' }] }]);
	});

	it('returns the QR code as a binary PNG so n8n can preview it', async () => {
		const png = Buffer.from('fake-png');
		const qrcode = `data:image/png;base64,${png.toString('base64')}`;
		const { ctx } = fakeContext([{ resource: 'instance', operation: 'getQr' }], {
			response: { status: 200, phoneConnected: false, qrcode },
		});
		const [[item]] = await new Wame().execute.call(ctx);
		expect(item.json).toEqual({ status: 200, phoneConnected: false, qrcode });
		expect(item.binary).toEqual({
			qrcode: { data: png.toString('base64'), fileName: 'qrcode.png', mimeType: 'image/png' },
		});
	});

	it('hides the instance key in the output, keeping the QR code binary', async () => {
		const key = 'key-teste-1';
		const png = Buffer.from('fake-png');
		const { ctx } = fakeContext([{ resource: 'instance', operation: 'getQr' }], {
			response: { status: 200, image: `https://s.test/assets/${key}_qrcode.png`, qrcode: `data:image/png;base64,${png.toString('base64')}` },
			apiKey: key,
		});
		const [[item]] = await new Wame().execute.call(ctx);
		expect(JSON.stringify(item.json)).not.toContain(key);
		expect(item.json.image).toBe('https://s.test/assets/…te-1_qrcode.png');
		expect(item.binary?.qrcode).toBeDefined();
	});

	it('leaves the item without binary when the API returns no QR code', async () => {
		const { ctx } = fakeContext([{ resource: 'instance', operation: 'getQr' }], {
			response: { status: 200, phoneConnected: true },
		});
		const [[item]] = await new Wame().execute.call(ctx);
		expect(item.binary).toBeUndefined();
	});

	it('sends query string for GET operations', async () => {
		const { ctx, http } = fakeContext([{ resource: 'contact', operation: 'checkNumber', number: '5511999999999' }]);
		await new Wame().execute.call(ctx);
		expect(http).toHaveBeenCalledWith('wameApi', {
			method: 'GET',
			url: 'https://s.test/K/actions/registered',
			qs: { number: '5511999999999' },
			json: true,
		});
	});

	it('returns one output item per input item', async () => {
		const { ctx, http } = fakeContext([textItem, { ...textItem, text: 'tchau' }]);
		const out = await new Wame().execute.call(ctx);
		expect(http).toHaveBeenCalledTimes(2);
		expect(out[0].map((i) => i.pairedItem)).toEqual([{ item: 0 }, { item: 1 }]);
	});

	it('wraps non-object responses so the item json is always an object', async () => {
		const { ctx } = fakeContext([textItem], { response: true });
		const out = await new Wame().execute.call(ctx);
		expect(out[0][0].json).toEqual({ result: true });
	});

	const apiError = { message: 'Request failed with status code 422', response: { status: 422, data: { message: 'invalid number' } } };

	it('surfaces the API message when the request fails', async () => {
		const { ctx } = fakeContext([textItem], { error: apiError });
		await expect(new Wame().execute.call(ctx)).rejects.toThrow('invalid number');
	});

	// O helper do n8n já lança NodeApiError (mensagem genérica, a da API em `description`).
	const node = { id: '1', name: 'WAME', type: 't', typeVersion: 1, position: [0, 0], parameters: {} } as INode;
	const wrapped = () =>
		new NodeApiError(
			node,
			Object.assign(new Error('Request failed with status code 422'), {
				isAxiosError: true,
				response: { status: 422, data: { status: 422, message: 'Number not on WhatsApp' } },
			}) as never,
		);

	it('surfaces the API message from the NodeApiError the n8n helper throws', async () => {
		const { ctx } = fakeContext([textItem], { error: wrapped() });
		await expect(new Wame().execute.call(ctx)).rejects.toThrow('Number not on WhatsApp');
	});

	it('gives the API message to continueOnFail items even when n8n already wrapped the error', async () => {
		const { ctx } = fakeContext([textItem], { error: wrapped(), continueOnFail: true });
		const out = await new Wame().execute.call(ctx);
		expect(out[0][0].json).toEqual({ error: 'Number not on WhatsApp' });
	});

	it('keeps going with an error item when continueOnFail is on', async () => {
		const { ctx } = fakeContext([textItem], { error: apiError, continueOnFail: true });
		const out = await new Wame().execute.call(ctx);
		expect(out).toEqual([[{ json: { error: 'invalid number' }, pairedItem: { item: 0 } }]]);
	});
});
