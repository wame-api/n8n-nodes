/**
 * A key da instância é a credencial: quem tem a key opera a instância. Ela vem no corpo das
 * respostas e dos webhooks (`instance`, `metadata.phone_number_id`, a URL do QR) e também em
 * `entry[].id`, que a API "mascara" só com base64 — reversível. Tudo o que o nó devolve passa
 * por aqui, para a key não ficar visível no editor, nos logs de execução nem em gravação de tela.
 *
 * Fica só o final da key (`…3042`), o bastante para distinguir instâncias no mesmo workflow.
 */

// Abaixo disso a key não se distingue de texto comum e trocar tudo quebraria o conteúdo.
const MIN_KEY_LENGTH = 8;

export function redactKey<T>(value: T, key: string): T {
	if (typeof key !== 'string' || key.length < MIN_KEY_LENGTH) return value;
	const masked = `…${key.slice(-4)}`;
	const forms = [key, Buffer.from(key).toString('base64').replace(/=+$/, '')];
	const walk = (v: unknown): unknown => {
		if (typeof v === 'string') return forms.reduce((s, f) => s.split(f).join(masked), v);
		if (Array.isArray(v)) return v.map(walk);
		if (v && typeof v === 'object') {
			return Object.fromEntries(Object.entries(v as Record<string, unknown>).map(([k, x]) => [k, walk(x)]));
		}
		return v;
	};
	return walk(value) as T;
}
