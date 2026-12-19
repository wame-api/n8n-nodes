import { isRegistered, mergeWebhook, restoreWebhook } from '../nodes/WameTrigger/webhookConfig';

const N8N = 'https://n8n.test/webhook/abc';

const current = {
	allowWebhook: true,
	allowNumber: '5511999999999',
	webhookFormat: 'meta',
	webhookMessage: 'https://crm.test/in',
	webhookMessageFromMe: '',
	webhookGroup: 'https://crm.test/groups',
	webhookConnection: '',
	webhookQrCode: '',
	webhookHistory: 'https://crm.test/history',
	webhookFlowResponse: 'https://crm.test/flows',
};

describe('mergeWebhook', () => {
	it('points only the chosen events to n8n', () => {
		const { next } = mergeWebhook(current, ['webhookMessage', 'webhookConnection'], N8N);
		expect(next.webhookMessage).toBe(N8N);
		expect(next.webhookConnection).toBe(N8N);
		expect(next.webhookGroup).toBe('https://crm.test/groups');
	});

	it('preserves every field it does not own, including ones outside the public schema', () => {
		const { next } = mergeWebhook(current, ['webhookMessage'], N8N);
		expect(next.webhookFlowResponse).toBe('https://crm.test/flows');
		expect(next.webhookHistory).toBe('https://crm.test/history');
		expect(next.allowNumber).toBe('5511999999999');
		expect(next.webhookFormat).toBe('meta');
	});

	it('turns webhooks on', () => {
		expect(mergeWebhook({ ...current, allowWebhook: false }, ['webhookMessage'], N8N).next.allowWebhook).toBe(true);
	});

	it('remembers what each chosen event pointed to before', () => {
		const { previous } = mergeWebhook(current, ['webhookMessage', 'webhookConnection'], N8N);
		expect(previous).toEqual({ webhookMessage: 'https://crm.test/in', webhookConnection: '' });
	});

	it('does not remember its own URL as the previous value', () => {
		const { previous } = mergeWebhook({ ...current, webhookMessage: N8N }, ['webhookMessage'], N8N);
		expect(previous).toEqual({ webhookMessage: '' });
	});

	it('uses the stored previous value only for fields that already point to n8n', () => {
		const live = { ...current, webhookMessage: N8N, webhookGroup: 'https://new-crm.test/g' };
		const stored = { webhookMessage: 'https://crm.test/in', webhookGroup: 'https://old-crm.test/g' };
		const { previous } = mergeWebhook(live, ['webhookMessage', 'webhookGroup'], N8N, stored);
		expect(previous).toEqual({ webhookMessage: 'https://crm.test/in', webhookGroup: 'https://new-crm.test/g' });
	});

	it('remembers whether webhooks were turned off', () => {
		expect(mergeWebhook({ ...current, allowWebhook: false }, ['webhookMessage'], N8N).previousAllow).toBe(false);
		expect(mergeWebhook(current, ['webhookMessage'], N8N).previousAllow).toBe(true);
	});

	it('refuses to write when the current configuration could not be read', () => {
		expect(() => mergeWebhook(undefined, ['webhookMessage'], N8N)).toThrow(
			'Could not read the current webhook configuration',
		);
	});
});

describe('restoreWebhook', () => {
	it('puts back the previous value of fields that still point to n8n', () => {
		const live = { ...current, webhookMessage: N8N, webhookConnection: N8N };
		const restored = restoreWebhook(live, { webhookMessage: 'https://crm.test/in', webhookConnection: '' }, N8N);
		expect(restored.webhookMessage).toBe('https://crm.test/in');
		expect(restored.webhookConnection).toBe('');
	});

	it('leaves alone a field someone else took over meanwhile', () => {
		const live = { ...current, webhookMessage: 'https://other-flow.test/x' };
		const restored = restoreWebhook(live, { webhookMessage: 'https://crm.test/in' }, N8N);
		expect(restored.webhookMessage).toBe('https://other-flow.test/x');
	});

	it('never changes the payload format or unrelated fields', () => {
		const live = { ...current, webhookMessage: N8N };
		const restored = restoreWebhook(live, { webhookMessage: '' }, N8N);
		expect(restored.webhookFormat).toBe('meta');
		expect(restored.webhookFlowResponse).toBe('https://crm.test/flows');
		expect(restored.allowNumber).toBe('5511999999999');
	});
});

describe('restoreWebhook — allowWebhook', () => {
	it('turns webhooks back off when they were off before', () => {
		const live = { ...current, webhookMessage: N8N };
		expect(restoreWebhook(live, { webhookMessage: '' }, N8N, false).allowWebhook).toBe(false);
	});

	it('leaves allowWebhook alone when it was on or unknown', () => {
		const live = { ...current, webhookMessage: N8N };
		expect(restoreWebhook(live, { webhookMessage: '' }, N8N, true).allowWebhook).toBe(true);
		expect(restoreWebhook(live, { webhookMessage: '' }, N8N).allowWebhook).toBe(true);
	});
});

describe('isRegistered', () => {
	it('is true only when every chosen event already points to n8n', () => {
		const live = { ...current, webhookMessage: N8N, webhookConnection: N8N };
		expect(isRegistered(live, ['webhookMessage', 'webhookConnection'], N8N)).toBe(true);
		expect(isRegistered(live, ['webhookMessage', 'webhookGroup'], N8N)).toBe(false);
	});

	it('is false when the configuration is missing', () => {
		expect(isRegistered(undefined, ['webhookMessage'], N8N)).toBe(false);
	});
});
