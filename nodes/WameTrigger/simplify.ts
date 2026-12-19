/**
 * Campos prontos a partir do evento bruto, nos dois formatos que a instância pode emitir
 * (`webhookFormat` nativo ou o envelope da Cloud API da Meta). O gatilho não troca o formato
 * da instância — ele vale para todos os consumidores dela —, então lê os dois.
 *
 * É o trabalho que todo tutorial faz num nó Code depois do Webhook. Evento que não é
 * mensagem (status de entrega, conexão, QR) devolve `null` e o gatilho entrega só o bruto.
 */

export type SimpleEvent = {
	provider: string;
	instance: string;
	from: string;
	name: string;
	text: string;
	type: string;
	messageId: string;
	fromMe: boolean;
	isGroup: boolean;
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Any = any;

const str = (v: unknown): string => (typeof v === 'string' ? v : v == null ? '' : String(v));

export function simplifyEvent(body: Any): SimpleEvent | null {
	if (!body || typeof body !== 'object') return null;
	if (Array.isArray(body.entry)) return fromMeta(body);
	if (body.data && typeof body.data === 'object') return fromNative(body);
	return null;
}

function fromMeta(body: Any): SimpleEvent | null {
	const value = body.entry?.[0]?.changes?.[0]?.value ?? {};
	const msg = value.messages?.[0];
	if (!msg) return null;
	const type = str(msg.type);
	const content = msg[type] ?? {};
	const text =
		type === 'text'
			? str(content.body)
			: type === 'interactive'
				? str(content.button_reply?.title ?? content.list_reply?.title)
				: str(content.caption);
	return {
		provider: str(body.provider) || 'whatsapp',
		instance: str(body.instance),
		from: str(msg.from),
		name: str(value.contacts?.[0]?.profile?.name),
		text,
		type,
		messageId: str(msg.id),
		fromMe: msg.from_me === true,
		isGroup: Boolean(msg.group_id) || msg.chat_type === 'group',
	};
}

function nativeType(messageType: string): string {
	if (messageType === 'conversation' || messageType === 'extendedTextMessage') return 'text';
	return messageType.replace(/Message$/, '');
}

function fromNative(body: Any): SimpleEvent | null {
	const d = body.data;
	if (!d.messageId) return null;
	const messageType = str(d.messageType);
	const c = d.msgContent ?? {};
	const text = str(c.conversation || c.extendedTextMessage?.text || c[messageType]?.caption);
	const isGroup = d.isGroup === true;
	// Em 1:1 o telefone resolvido (`phoneNumber`) vale mais que o `from`, que pode ser um
	// @lid; em grupo o `from` é o grupo, que é para onde a resposta deve ir.
	const from = isGroup ? str(d.from) : str(d.phoneNumber) || str(d.from);
	const name = str(d.pushName) === 'unknown' ? '' : str(d.pushName);
	return {
		provider: str(body.provider) || 'whatsapp',
		instance: str(body.instance),
		from,
		name,
		text,
		type: nativeType(messageType),
		messageId: str(d.messageId),
		fromMe: d.me === true,
		isGroup,
	};
}
