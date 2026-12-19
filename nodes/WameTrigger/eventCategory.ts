/**
 * Tudo o que a instância manda pelo `webhookMessage` chega na MESMA URL: a mensagem, o
 * "digitando" (presence), o status de entrega/leitura e as atualizações (chamada, edição,
 * reação, exclusão). A API não separa, então o gatilho separa aqui para o usuário escolher.
 *
 * `null` = evento que não passa pelo `webhookMessage` (conexão, QR, grupo, health): o
 * filtro de categorias não se aplica a ele.
 */

export type EventCategory = 'message' | 'typing' | 'status' | 'update';

export type PresenceEvent = {
	provider: string;
	instance: string;
	from: string;
	presence: string;
	isGroup: boolean;
};

type Obj = Record<string, unknown>;

const obj = (v: unknown): Obj => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Obj) : {});
const str = (v: unknown): string => (typeof v === 'string' ? v : v == null ? '' : String(v));
const hasItems = (v: unknown): boolean => Array.isArray(v) && v.length > 0;

function metaChange(body: Obj): { field: string; value: Obj } | null {
	if (!Array.isArray(body.entry)) return null;
	const change = obj(obj(obj(body.entry[0]).changes && (obj(body.entry[0]).changes as unknown[])[0]));
	return { field: str(change.field), value: obj(change.value) };
}

export function eventCategory(body: unknown): EventCategory | null {
	const b = obj(body);
	const meta = metaChange(b);
	if (meta) {
		if (meta.field === 'presence') return 'typing';
		if (meta.field === 'call') return 'update';
		if (meta.field !== 'messages') return null;
		if (hasItems(meta.value.messages)) return 'message';
		if (hasItems(meta.value.statuses)) return 'status';
		return 'update';
	}
	const data = obj(b.data);
	switch (str(b.type)) {
		case 'message':
		case 'messageFromMe':
			return 'message';
		case 'presence':
			return 'typing';
		case 'messageReceipt':
		case 'messageSendError':
			return 'status';
		case 'updateMessage':
			return data.type === 'status' ? 'status' : 'update';
		case 'deleted':
		case 'call':
			return 'update';
		case '':
			// Corpo nativo sem `type`: é mensagem se tiver id de mensagem.
			return data.messageId ? 'message' : null;
		default:
			return null;
	}
}

const digits = (jid: string): string => jid.split('@')[0].split(':')[0];

/** Quem está digitando/gravando, nos dois formatos. Outro evento → null. */
export function simplifyPresence(body: unknown): PresenceEvent | null {
	const b = obj(body);
	const provider = str(b.provider) || 'whatsapp';
	const instance = str(b.instance);
	const meta = metaChange(b);
	if (meta) {
		if (meta.field !== 'presence') return null;
		const p = obj(meta.value.presence);
		const from = str(p.wa_id);
		return { provider, instance, from, presence: str(p.status), isGroup: false };
	}
	if (str(b.type) !== 'presence') return null;
	const data = obj(b.data);
	const id = str(data.id);
	const presences = obj(data.presences);
	// Em 1:1 a chave é o próprio chat; em grupo é o participante, então vale a primeira.
	const entry = obj(presences[id] ?? Object.values(presences)[0]);
	return {
		provider,
		instance,
		from: digits(id),
		presence: str(entry.lastKnownPresence),
		isGroup: data.isGroup === true,
	};
}

export type MessageKind =
	| 'text'
	| 'image'
	| 'video'
	| 'audio'
	| 'document'
	| 'sticker'
	| 'location'
	| 'contact'
	| 'reply'
	| 'reaction'
	| 'other';

// Os dois formatos nomeiam o mesmo tipo de jeitos diferentes (nativo: `imageMessage` sem o
// sufixo, `ptv`, `listResponse`; Meta: `contacts`, `interactive`, `button`).
const KINDS: Record<string, MessageKind> = {
	text: 'text',
	image: 'image',
	instantImage: 'image',
	video: 'video',
	ptv: 'video',
	audio: 'audio',
	document: 'document',
	documentWithCaption: 'document',
	sticker: 'sticker',
	location: 'location',
	liveLocation: 'location',
	contact: 'contact',
	contacts: 'contact',
	contactsArray: 'contact',
	interactive: 'reply',
	button: 'reply',
	buttonsResponse: 'reply',
	listResponse: 'reply',
	templateButtonReply: 'reply',
	interactiveResponse: 'reply',
	reaction: 'reaction',
};

/** `type` do evento simplificado → a opção que o usuário marca em Message Types. */
export function messageKind(type: string): MessageKind {
	return KINDS[type] ?? 'other';
}
