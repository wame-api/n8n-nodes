import { eventCategory, messageKind, simplifyPresence } from '../nodes/WameTrigger/eventCategory';
import metaText from './fixtures/meta-text.json';
import metaStatus from './fixtures/meta-status.json';
import metaPresence from './fixtures/meta-presence.json';
import nativeText from './fixtures/native-text.json';
import nativePresence from './fixtures/native-presence.json';

const meta = (field: string, value: Record<string, unknown>) => ({
	object: 'wame',
	instance: 'K',
	entry: [{ id: '0', changes: [{ field, value }] }],
});
const native = (type: string, data: Record<string, unknown> = {}) => ({ instance: 'K', type, data });

describe('eventCategory', () => {
	it('classifies the Meta envelope by field and content', () => {
		expect(eventCategory(metaText)).toBe('message');
		expect(eventCategory(metaStatus)).toBe('status');
		expect(eventCategory(metaPresence)).toBe('typing');
		expect(eventCategory(meta('call', { calls: [] }))).toBe('update');
	});

	it('classifies the native body by type', () => {
		expect(eventCategory(nativeText)).toBe('message');
		expect(eventCategory(native('messageFromMe', { messageId: 'X' }))).toBe('message');
		expect(eventCategory(nativePresence)).toBe('typing');
		expect(eventCategory(native('updateMessage', { type: 'status' }))).toBe('status');
		expect(eventCategory(native('messageReceipt'))).toBe('status');
		expect(eventCategory(native('messageSendError'))).toBe('status');
		expect(eventCategory(native('updateMessage', { type: 'reaction' }))).toBe('update');
		expect(eventCategory(native('deleted'))).toBe('update');
		expect(eventCategory(native('call'))).toBe('update');
	});

	it('leaves connection, QR code and group events out of the message filter', () => {
		expect(eventCategory(native('connection'))).toBeNull();
		expect(eventCategory(native('qrcode'))).toBeNull();
		expect(eventCategory(native('group'))).toBeNull();
		expect(eventCategory(meta('connection', {}))).toBeNull();
		expect(eventCategory(meta('qrcode', {}))).toBeNull();
		expect(eventCategory(meta('groups', {}))).toBeNull();
		expect(eventCategory(null)).toBeNull();
	});
});

describe('simplifyPresence', () => {
	it('reads who is typing from the Meta envelope', () => {
		expect(simplifyPresence(metaPresence)).toEqual({
			provider: 'whatsapp',
			instance: 'K',
			from: '5511999999999',
			presence: 'composing',
			isGroup: false,
		});
	});

	it('reads who is recording from the native body', () => {
		expect(simplifyPresence(nativePresence)).toEqual({
			provider: 'whatsapp',
			instance: 'K',
			from: '5511999999999',
			presence: 'recording',
			isGroup: false,
		});
	});

	it('returns null for events that are not presence', () => {
		expect(simplifyPresence(metaText)).toBeNull();
		expect(simplifyPresence(nativeText)).toBeNull();
	});
});

describe('messageKind', () => {
	it('groups the type names of both formats into the options the user picks', () => {
		const cases: Array<[string, string]> = [
			['text', 'text'],
			['image', 'image'],
			['instantImage', 'image'],
			['video', 'video'],
			['ptv', 'video'],
			['audio', 'audio'],
			['document', 'document'],
			['documentWithCaption', 'document'],
			['sticker', 'sticker'],
			['location', 'location'],
			['liveLocation', 'location'],
			['contact', 'contact'],
			['contacts', 'contact'],
			['contactsArray', 'contact'],
			['interactive', 'reply'],
			['button', 'reply'],
			['buttonsResponse', 'reply'],
			['listResponse', 'reply'],
			['templateButtonReply', 'reply'],
			['interactiveResponse', 'reply'],
			['reaction', 'reaction'],
			['unsupported', 'other'],
			['poll', 'other'],
		];
		for (const [type, kind] of cases) expect([type, messageKind(type)]).toEqual([type, kind]);
	});
});
