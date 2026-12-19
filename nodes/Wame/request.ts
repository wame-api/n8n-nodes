/**
 * Tradução de "recurso/operação + parâmetros do nó" para a chamada HTTP da API da WAME.
 *
 * Fica separado do `.node.ts` para ser testável sem o runtime do n8n: o nó só lê os
 * parâmetros, chama `buildRequest` e prefixa `baseUrl(server, key)`.
 */

export type WameRequest = {
	method: 'GET' | 'POST';
	path: string;
	body?: Record<string, unknown>;
	qs?: Record<string, string>;
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Params = Record<string, any>;

/**
 * Número de WhatsApp vira só dígitos (`+55 (11) 99999-9999` → `5511999999999`), porque é o
 * erro mais comum de quem cola o telefone formatado. JID (`@g.us`, `@lid`, `@newsletter`)
 * e IDs de Instagram/Messenger/Telegram passam intactos: tirar caracteres deles quebraria
 * o destinatário.
 */
export function normalizeTo(to: string, provider: string): string {
	const value = String(to ?? '').trim();
	if (provider !== 'whatsapp' || value.includes('@')) return value;
	return value.replace(/\D/g, '');
}

function isEmpty(v: unknown): boolean {
	return v === undefined || v === null || v === '';
}

/** Copia só os campos preenchidos, para não mandar `caption: ""` e afins à API. */
function compact(obj: Params): Params {
	const out: Params = {};
	for (const [k, v] of Object.entries(obj)) if (!isEmpty(v)) out[k] = v;
	return out;
}

function withTarget(p: Params, rest: Params): Params {
	const provider = p.provider || 'whatsapp';
	const body: Params = { to: normalizeTo(p.to, provider), ...compact(rest) };
	if (provider !== 'whatsapp') body.provider = provider;
	return body;
}

const post = (path: string, body: Params): WameRequest => ({ method: 'POST', path, body });

export function buildRequest(resource: string, operation: string, p: Params): WameRequest {
	switch (`${resource}/${operation}`) {
		case 'message/sendText':
			return post('/message/text', withTarget(p, { text: p.text }));
		case 'message/sendImage':
			return post('/message/image', withTarget(p, { url: p.url, caption: p.caption }));
		case 'message/sendVideo':
			return post('/message/video', withTarget(p, { url: p.url, caption: p.caption }));
		case 'message/sendAudio':
			return post('/message/audio', withTarget(p, { url: p.url }));
		case 'message/sendDocument':
			return post(
				'/message/document',
				withTarget(p, { url: p.url, mimetype: p.mimetype, fileName: p.fileName, caption: p.caption }),
			);
		case 'message/sendButtons':
			return post(
				'/message/button_reply',
				withTarget(p, {
					header: { title: p.header },
					text: p.text,
					footer: p.footer,
					buttons: (p.buttons ?? []).map((b: Params) => ({ type: 'quick_reply', id: b.id, text: b.text })),
				}),
			);
		case 'message/sendList':
			return post(
				'/message/list',
				withTarget(p, {
					buttonText: p.buttonText,
					text: p.text,
					title: p.title,
					footer: p.footer,
					sections: (p.sections ?? []).map((s: Params) => ({
						title: s.title,
						rows: (s.rows ?? []).map((r: Params) => compact({ rowId: r.rowId, title: r.title, description: r.description })),
					})),
				}),
			);
		case 'message/sendLocation':
			return post(
				'/message/location',
				withTarget(p, {
					location: compact({ latitude: p.latitude, longitude: p.longitude, name: p.name, address: p.address }),
				}),
			);
		case 'message/react':
			return post('/message/reaction', withTarget(p, { msgId: p.msgId, text: p.text }));
		case 'message/markRead':
			return post('/message/read', { messageId: p.messageId });
		case 'presence/set':
			return post('/message/presence', withTarget(p, { status: p.status }));
		case 'contact/checkNumber':
			return { method: 'GET', path: '/actions/registered', qs: { number: normalizeTo(p.number, 'whatsapp') } };
		case 'instance/getStatus':
			return { method: 'GET', path: '/instance' };
		case 'instance/getQr':
			return { method: 'POST', path: '/instance' };
		default:
			throw new Error(`Unsupported operation: ${resource}/${operation}`);
	}
}
