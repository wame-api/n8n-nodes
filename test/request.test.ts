import { buildRequest, normalizeTo } from '../nodes/Wame/request';

const to = '5511999999999';

describe('buildRequest — message', () => {
	it('sendText', () => {
		expect(buildRequest('message', 'sendText', { to, text: 'oi' })).toEqual({
			method: 'POST',
			path: '/message/text',
			body: { to, text: 'oi' },
		});
	});

	it('sendImage with caption', () => {
		expect(buildRequest('message', 'sendImage', { to, url: 'https://x/a.png', caption: 'c' })).toEqual({
			method: 'POST',
			path: '/message/image',
			body: { to, url: 'https://x/a.png', caption: 'c' },
		});
	});

	it('sendVideo', () => {
		expect(buildRequest('message', 'sendVideo', { to, url: 'https://x/a.mp4' })).toEqual({
			method: 'POST',
			path: '/message/video',
			body: { to, url: 'https://x/a.mp4' },
		});
	});

	it('sendAudio', () => {
		expect(buildRequest('message', 'sendAudio', { to, url: 'https://x/a.ogg' })).toEqual({
			method: 'POST',
			path: '/message/audio',
			body: { to, url: 'https://x/a.ogg' },
		});
	});

	it('sendDocument', () => {
		expect(
			buildRequest('message', 'sendDocument', {
				to,
				url: 'https://x/a.pdf',
				mimetype: 'application/pdf',
				fileName: 'a.pdf',
			}),
		).toEqual({
			method: 'POST',
			path: '/message/document',
			body: { to, url: 'https://x/a.pdf', mimetype: 'application/pdf', fileName: 'a.pdf' },
		});
	});

	it('sendButtons', () => {
		expect(
			buildRequest('message', 'sendButtons', {
				to,
				header: 'Título',
				text: 'Escolha',
				footer: 'rodapé',
				buttons: [
					{ id: 'sim', text: 'Sim' },
					{ id: 'nao', text: 'Não' },
				],
			}),
		).toEqual({
			method: 'POST',
			path: '/message/button_reply',
			body: {
				to,
				header: { title: 'Título' },
				text: 'Escolha',
				footer: 'rodapé',
				buttons: [
					{ type: 'quick_reply', id: 'sim', text: 'Sim' },
					{ type: 'quick_reply', id: 'nao', text: 'Não' },
				],
			},
		});
	});

	it('sendList', () => {
		expect(
			buildRequest('message', 'sendList', {
				to,
				buttonText: 'Ver',
				text: 'Menu',
				sections: [{ title: 'Serviços', rows: [{ rowId: 'sup', title: 'Suporte', description: 'Falar' }] }],
			}),
		).toEqual({
			method: 'POST',
			path: '/message/list',
			body: {
				to,
				buttonText: 'Ver',
				text: 'Menu',
				sections: [{ title: 'Serviços', rows: [{ rowId: 'sup', title: 'Suporte', description: 'Falar' }] }],
			},
		});
	});

	it('sendLocation', () => {
		expect(
			buildRequest('message', 'sendLocation', { to, latitude: -15.6, longitude: -56.1, name: 'Loja' }),
		).toEqual({
			method: 'POST',
			path: '/message/location',
			body: { to, location: { latitude: -15.6, longitude: -56.1, name: 'Loja' } },
		});
	});

	it('react', () => {
		expect(buildRequest('message', 'react', { to, msgId: 'ABC', text: '👍' })).toEqual({
			method: 'POST',
			path: '/message/reaction',
			body: { to, msgId: 'ABC', text: '👍' },
		});
	});

	it('markRead', () => {
		expect(buildRequest('message', 'markRead', { messageId: 'ABC' })).toEqual({
			method: 'POST',
			path: '/message/read',
			body: { messageId: 'ABC' },
		});
	});
});

describe('buildRequest — other resources', () => {
	it('presence/set', () => {
		expect(buildRequest('presence', 'set', { to, status: 'composing' })).toEqual({
			method: 'POST',
			path: '/message/presence',
			body: { to, status: 'composing' },
		});
	});

	it('contact/checkNumber', () => {
		expect(buildRequest('contact', 'checkNumber', { number: '+55 11 99999-9999' })).toEqual({
			method: 'GET',
			path: '/actions/registered',
			qs: { number: '5511999999999' },
		});
	});

	it('instance/getStatus', () => {
		expect(buildRequest('instance', 'getStatus', {})).toEqual({ method: 'GET', path: '/instance' });
	});

	it('instance/getQr', () => {
		expect(buildRequest('instance', 'getQr', {})).toEqual({ method: 'POST', path: '/instance' });
	});

	it('rejects unknown operations', () => {
		expect(() => buildRequest('message', 'fly', {})).toThrow('Unsupported operation: message/fly');
	});
});

describe('buildRequest — provider and optional fields', () => {
	it('adds provider only when it is not whatsapp', () => {
		expect(buildRequest('message', 'sendText', { to: '777', text: 'oi', provider: 'telegram' }).body).toEqual({
			to: '777',
			text: 'oi',
			provider: 'telegram',
		});
		expect(buildRequest('message', 'sendText', { to, text: 'oi', provider: 'whatsapp' }).body).toEqual({
			to,
			text: 'oi',
		});
	});

	it('drops empty optional fields', () => {
		expect(buildRequest('message', 'sendImage', { to, url: 'https://x/a.png', caption: '' }).body).toEqual({
			to,
			url: 'https://x/a.png',
		});
		expect(buildRequest('message', 'sendButtons', { to, header: 'h', text: 't', footer: '', buttons: [] }).body).toEqual(
			{ to, header: { title: 'h' }, text: 't', buttons: [] },
		);
	});

	it('normalizes the recipient', () => {
		expect(buildRequest('message', 'sendText', { to: '+55 (11) 99999-9999', text: 'oi' }).body?.to).toBe(to);
	});
});

describe('normalizeTo', () => {
	it('keeps only digits for whatsapp phone numbers', () => {
		expect(normalizeTo('+55 (11) 99999-9999', 'whatsapp')).toBe('5511999999999');
	});

	it('keeps group, lid and newsletter JIDs intact', () => {
		expect(normalizeTo('1203630@g.us', 'whatsapp')).toBe('1203630@g.us');
		expect(normalizeTo('123@lid', 'whatsapp')).toBe('123@lid');
	});

	it('keeps ids of other channels intact', () => {
		expect(normalizeTo('17841400-abc', 'instagram')).toBe('17841400-abc');
		expect(normalizeTo('-100123', 'telegram')).toBe('-100123');
	});

	it('trims whitespace', () => {
		expect(normalizeTo('  5511999999999 ', 'whatsapp')).toBe('5511999999999');
		expect(normalizeTo(' 123@lid ', 'whatsapp')).toBe('123@lid');
	});
});
