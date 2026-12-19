import { redactKey } from '../nodes/Wame/redact';

const KEY = 'key-teste-1';
const b64 = Buffer.from(KEY).toString('base64').replace(/=+$/, '');

describe('redactKey', () => {
	it('hides the key and its base64 form anywhere in the value, keeping the last 4 characters', () => {
		const body = {
			instance: KEY,
			entry: [{ id: `wame.${b64}`, changes: [{ value: { metadata: { phone_number_id: KEY } } }] }],
			image: `https://s.test/assets/${KEY}_qrcode.png?v=1`,
			count: 3,
			ok: true,
			nothing: null,
		};
		expect(redactKey(body, KEY)).toEqual({
			instance: '…te-1',
			entry: [{ id: 'wame.…te-1', changes: [{ value: { metadata: { phone_number_id: '…te-1' } } }] }],
			image: 'https://s.test/assets/…te-1_qrcode.png?v=1',
			count: 3,
			ok: true,
			nothing: null,
		});
	});

	it('does not touch anything when the key is too short to be told apart from normal text', () => {
		const body = { instance: 'K', text: 'OK' };
		expect(redactKey(body, 'K')).toEqual(body);
	});
});
