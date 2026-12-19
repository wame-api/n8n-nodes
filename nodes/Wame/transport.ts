/** `${server}/${key}`, sem barra dupla quando o server vem com barra no fim. */
export function baseUrl(server: string, key: string): string {
	return `${server.replace(/\/+$/, '')}/${key}`;
}

/**
 * A API responde erro como `{ status, message }`. O axios põe isso em `response.data`; o
 * helper do n8n, conforme a versão, em `response.body`. Sem isto o usuário via só
 * "Request failed with status code 422" e não sabia que o número estava errado.
 */
type ErrorLike = {
	message?: string;
	description?: unknown;
	cause?: ErrorLike;
	response?: { data?: unknown; body?: unknown };
};

/**
 * No n8n real, `httpRequestWithAuthentication` já lança `NodeApiError`: a `message` vira a
 * genérica ("Your request is invalid…") e o que a API disse fica em `description` e no
 * `cause` (o erro original). Os dois caminhos são lidos antes de cair na `message`.
 */
export function apiErrorMessage(error: unknown): string {
	const e = (error ?? {}) as ErrorLike;
	for (const source of [e, e.cause]) {
		for (const payload of [source?.response?.data, source?.response?.body]) {
			const msg = (payload as { message?: unknown } | undefined)?.message;
			if (typeof msg === 'string' && msg) return msg;
		}
	}
	if (typeof e.description === 'string' && e.description) return e.description;
	return e.message || 'Unknown error';
}

/**
 * Base para reconstruir um `NodeApiError` com as nossas opções. `new NodeApiError(node,
 * umNodeApiError, opts)` devolve o mesmo objeto e ignora `opts`, e o `NodeApiError` do
 * helper não guarda o erro original (`cause` e `errorResponse` vêm vazios) — então, quando o
 * erro já é do n8n, a base é um objeto simples com o que importa.
 */
export function originalError(error: unknown): Record<string, unknown> {
	const e = (error ?? {}) as { httpCode?: unknown; description?: unknown; message?: unknown; node?: unknown };
	if (!e.node) return e as Record<string, unknown>;
	return { message: e.message, description: e.description, httpCode: e.httpCode };
}
