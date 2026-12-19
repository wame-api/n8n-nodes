import type {
	IAuthenticateGeneric,
	Icon,
	ICredentialTestRequest,
	ICredentialType,
	INodeProperties,
} from 'n8n-workflow';

/**
 * A key da instância vai no CAMINHO da URL (`/{key}/...`), não num header: é o contrato da
 * API da WAME. Por isso os nós montam a URL com `baseUrl(server, key)` e o `authenticate`
 * abaixo só cuida da camada opcional de token (`Authorization: Bearer`), que vem desligada
 * por padrão — com ela desligada a API ignora o header, então mandar vazio é inofensivo.
 */
export class WameApi implements ICredentialType {
	name = 'wameApi';

	displayName = 'WAME API';

	icon: Icon = { light: 'file:wame.svg', dark: 'file:wame.dark.svg' };

	documentationUrl = 'https://wame.api.br/docs';

	properties: INodeProperties[] = [
		{
			displayName: 'Server',
			name: 'server',
			type: 'string',
			default: 'https://server.wame.api.br',
			description: 'Base URL of the WAME API',
		},
		{
			displayName: 'Instance Key',
			name: 'apiKey',
			type: 'string',
			typeOptions: { password: true },
			default: '',
			required: true,
			description: 'The instance key shown in the WAME dashboard',
		},
		{
			displayName: 'API Token',
			name: 'apiToken',
			type: 'string',
			typeOptions: { password: true },
			default: '',
			description:
				'Only needed if you turned on the optional token layer for this instance in the dashboard',
		},
	];

	authenticate: IAuthenticateGeneric = {
		type: 'generic',
		properties: {
			headers: {
				Authorization: '={{$credentials.apiToken ? "Bearer " + $credentials.apiToken : ""}}',
			},
		},
	};

	test: ICredentialTestRequest = {
		request: {
			baseURL: '={{$credentials.server.replace(/\\/+$/, "")}}',
			url: '=/{{$credentials.apiKey}}/instance',
			method: 'GET',
		},
	};
}
