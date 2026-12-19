import { WameApi } from '../credentials/WameApi.credentials';
import { apiErrorMessage, baseUrl } from '../nodes/Wame/transport';

describe('WameApi credential', () => {
	const cred = new WameApi();
	const prop = (name: string) => cred.properties.find((p) => p.name === name)!;

	it('is named wameApi', () => {
		expect(cred.name).toBe('wameApi');
	});

	it('defaults server to the public endpoint', () => {
		expect(prop('server').default).toBe('https://server.wame.api.br');
	});

	it('hides the key and the optional token', () => {
		expect(prop('apiKey').typeOptions?.password).toBe(true);
		expect(prop('apiToken').typeOptions?.password).toBe(true);
	});

	it('tests against the instance endpoint with the key in the path', () => {
		expect(cred.test.request.url).toBe('=/{{$credentials.apiKey}}/instance');
	});

	it('sends the bearer token only through authenticate', () => {
		expect(cred.authenticate).toEqual({
			type: 'generic',
			properties: {
				headers: {
					Authorization: '={{$credentials.apiToken ? "Bearer " + $credentials.apiToken : ""}}',
				},
			},
		});
	});
});

describe('baseUrl', () => {
	it('joins server and key', () => {
		expect(baseUrl('https://x.com', 'K')).toBe('https://x.com/K');
	});

	it('drops trailing slashes from server', () => {
		expect(baseUrl('https://x.com/', 'K')).toBe('https://x.com/K');
		expect(baseUrl('https://x.com//', 'K')).toBe('https://x.com/K');
	});
});

describe('apiErrorMessage', () => {
	it('prefers the message the API sent back', () => {
		expect(apiErrorMessage({ message: 'Request failed', response: { data: { message: 'invalid number' } } })).toBe(
			'invalid number',
		);
	});

	it('reads n8n-style errors that carry the body in response.body', () => {
		expect(apiErrorMessage({ message: 'x', response: { body: { message: 'no session' } } })).toBe('no session');
	});

	it('falls back to the error message', () => {
		expect(apiErrorMessage({ message: 'ECONNREFUSED' })).toBe('ECONNREFUSED');
	});
});

describe('apiErrorMessage — errors already wrapped by n8n', () => {
	it('reads the API message from a NodeApiError description', () => {
		const { NodeApiError } = jest.requireActual('n8n-workflow');
		const node = { id: '1', name: 'n', type: 't', typeVersion: 1, position: [0, 0], parameters: {} };
		const axiosLike = Object.assign(new Error('Request failed with status code 422'), {
			isAxiosError: true,
			response: { status: 422, data: { message: 'Number not on WhatsApp' } },
		});
		expect(apiErrorMessage(new NodeApiError(node, axiosLike))).toBe('Number not on WhatsApp');
	});
});
