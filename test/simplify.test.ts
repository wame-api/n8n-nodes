import { simplifyEvent } from '../nodes/WameTrigger/simplify';
import metaText from './fixtures/meta-text.json';
import metaStatus from './fixtures/meta-status.json';
import metaGroupEcho from './fixtures/meta-group-echo.json';
import nativeText from './fixtures/native-text.json';
import nativeLidImage from './fixtures/native-lid-image.json';
import nativeExtended from './fixtures/native-extended.json';

describe('simplifyEvent — Meta envelope', () => {
	it('extracts a received text', () => {
		expect(simplifyEvent(metaText)).toEqual({
			provider: 'whatsapp',
			instance: 'K',
			from: '5511999999999',
			name: 'Maria',
			text: 'Oi, quero um orçamento',
			type: 'text',
			messageId: 'wamid.1',
			fromMe: false,
			isGroup: false,
		});
	});

	it('reads captions, groups and echoes', () => {
		expect(simplifyEvent(metaGroupEcho)).toEqual({
			provider: 'whatsapp',
			instance: 'K',
			from: '5511999999999',
			name: '',
			text: 'foto do pedido',
			type: 'image',
			messageId: 'wamid.2',
			fromMe: true,
			isGroup: true,
		});
	});

	it('ignores delivery statuses', () => {
		expect(simplifyEvent(metaStatus)).toBeNull();
	});

	it('reads the title of a tapped button', () => {
		const body = JSON.parse(JSON.stringify(metaText));
		body.entry[0].changes[0].value.messages[0] = {
			from: '5511999999999',
			id: 'wamid.3',
			type: 'interactive',
			interactive: { type: 'button_reply', button_reply: { id: 'sim', title: 'Sim' } },
		};
		expect(simplifyEvent(body)?.text).toBe('Sim');
	});
});

describe('simplifyEvent — native payload', () => {
	it('extracts a plain conversation', () => {
		expect(simplifyEvent(nativeText)).toEqual({
			provider: 'whatsapp',
			instance: 'K',
			from: '5511999999999',
			name: 'João',
			text: 'Bom dia',
			type: 'text',
			messageId: '3EB0A1',
			fromMe: false,
			isGroup: false,
		});
	});

	it('prefers the resolved phone over a LID and reads media captions', () => {
		expect(simplifyEvent(nativeLidImage)).toEqual({
			provider: 'whatsapp',
			instance: 'K',
			from: '5511999999999',
			name: '',
			text: 'segue a nota',
			type: 'image',
			messageId: '3EB0A2',
			fromMe: true,
			isGroup: false,
		});
	});

	it('reads extended text in groups', () => {
		expect(simplifyEvent(nativeExtended)).toMatchObject({
			from: '1203630@g.us',
			name: 'Ana',
			text: 'link https://x.com',
			type: 'text',
			isGroup: true,
		});
	});
});

describe('simplifyEvent — anything else', () => {
	it('returns null for empty or unknown bodies', () => {
		expect(simplifyEvent({})).toBeNull();
		expect(simplifyEvent(undefined)).toBeNull();
		expect(simplifyEvent({ instance: 'K', type: 'connection', data: { connection: 'open' } })).toBeNull();
	});
});
