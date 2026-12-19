/**
 * O `PUT /{key}/instance` da API SUBSTITUI a configuração de webhook inteira. Mandar só os
 * campos do gatilho apagaria o que o cliente já tinha (CRM, Chatwoot, o
 * `webhookFlowResponse` que nem está no schema público). Por isso o gatilho sempre parte da
 * configuração atual lida no `GET /{key}/instance` e troca só os eventos que escolheu.
 */

export type WebhookEvent =
	| 'webhookMessage'
	| 'webhookMessageFromMe'
	| 'webhookGroup'
	| 'webhookConnection'
	| 'webhookQrCode';

export type WebhookConfig = Record<string, unknown>;

export type PreviousValues = Partial<Record<WebhookEvent, string>>;

/**
 * `stored` é o "anterior" que um create anterior já guardou (create chamado de novo sem
 * delete). Ele só vale para campos que AINDA apontam para o n8n: se o campo agora tem outra
 * URL, foi o cliente quem trocou depois, e ressuscitar o valor velho apagaria a troca.
 */
export function mergeWebhook(
	current: WebhookConfig | undefined,
	events: WebhookEvent[],
	url: string,
	stored: PreviousValues = {},
): { next: WebhookConfig; previous: PreviousValues; previousAllow: boolean } {
	if (!current || typeof current !== 'object') {
		throw new Error(
			'Could not read the current webhook configuration of this instance. Nothing was changed; configure the webhook URL manually in the WAME dashboard.',
		);
	}
	const next: WebhookConfig = { ...current, allowWebhook: true };
	const previous: PreviousValues = {};
	for (const event of events) {
		const old = typeof current[event] === 'string' ? (current[event] as string) : '';
		// Reativação: se o campo já é a nossa URL, o "anterior" de verdade já se perdeu;
		// guardar a própria URL faria a restauração nunca devolver nada.
		previous[event] = old === url ? (stored[event] ?? '') : old;
		next[event] = url;
	}
	// `allowWebhook` é um interruptor da instância inteira: ligá-lo para o n8n receber também
	// religa as outras URLs. Guardamos o valor para o delete desligar de novo.
	return { next, previous, previousAllow: current.allowWebhook !== false };
}

export function restoreWebhook(
	current: WebhookConfig,
	previous: PreviousValues,
	url: string,
	previousAllow?: boolean,
): WebhookConfig {
	const next: WebhookConfig = { ...current };
	if (previousAllow === false) next.allowWebhook = false;
	for (const [event, old] of Object.entries(previous) as [WebhookEvent, string][]) {
		// Outro fluxo (ou o cliente) assumiu o campo enquanto este estava ativo: não é nosso.
		if (current[event] === url) next[event] = old ?? '';
	}
	return next;
}

export function isRegistered(current: WebhookConfig | undefined, events: WebhookEvent[], url: string): boolean {
	if (!current) return false;
	return events.every((event) => current[event] === url);
}
