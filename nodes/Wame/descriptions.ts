import type { INodeProperties } from 'n8n-workflow';

const show = (resource: string, operation: string[]) => ({ show: { resource: [resource], operation } });

const SEND_OPS = [
	'sendText',
	'sendImage',
	'sendVideo',
	'sendAudio',
	'sendDocument',
	'sendButtons',
	'sendList',
	'sendLocation',
	'react',
];

export const resourceProperty: INodeProperties = {
	displayName: 'Resource',
	name: 'resource',
	type: 'options',
	noDataExpression: true,
	options: [
		{ name: 'Contact', value: 'contact' },
		{ name: 'Instance', value: 'instance' },
		{ name: 'Message', value: 'message' },
		{ name: 'Presence', value: 'presence' },
	],
	default: 'message',
};

export const operationProperties: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: { show: { resource: ['message'] } },
		options: [
			{ name: 'Mark as Read', value: 'markRead', action: 'Mark a message as read' },
			{ name: 'React', value: 'react', action: 'React to a message' },
			{ name: 'Send Audio', value: 'sendAudio', action: 'Send an audio' },
			{ name: 'Send Buttons', value: 'sendButtons', action: 'Send reply buttons' },
			{ name: 'Send Document', value: 'sendDocument', action: 'Send a document' },
			{ name: 'Send Image', value: 'sendImage', action: 'Send an image' },
			{ name: 'Send List', value: 'sendList', action: 'Send a list' },
			{ name: 'Send Location', value: 'sendLocation', action: 'Send a location' },
			{ name: 'Send Text', value: 'sendText', action: 'Send a text' },
			{ name: 'Send Video', value: 'sendVideo', action: 'Send a video' },
		],
		default: 'sendText',
	},
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: { show: { resource: ['contact'] } },
		options: [
			{
				name: 'Check Number',
				value: 'checkNumber',
				action: 'Check if a number is on whats app',
				description: 'Check whether a phone number has a WhatsApp account',
			},
		],
		default: 'checkNumber',
	},
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: { show: { resource: ['presence'] } },
		options: [{ name: 'Set', value: 'set', action: 'Set typing or recording indicator' }],
		default: 'set',
	},
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: { show: { resource: ['instance'] } },
		options: [
			{ name: 'Get QR Code', value: 'getQr', action: 'Get the QR code to connect' },
			{ name: 'Get Status', value: 'getStatus', action: 'Get the instance status' },
		],
		default: 'getStatus',
	},
];

const channel: INodeProperties = {
	displayName: 'Channel',
	name: 'provider',
	type: 'options',
	options: [
		{ name: 'WhatsApp', value: 'whatsapp' },
		{ name: 'Instagram', value: 'instagram' },
		{ name: 'Messenger', value: 'messenger' },
		{ name: 'Telegram', value: 'telegram' },
	],
	default: 'whatsapp',
	description: 'Channel connected to this instance. The request format is the same for all of them.',
};

const recipient: INodeProperties = {
	displayName: 'To',
	name: 'to',
	type: 'string',
	required: true,
	default: '',
	placeholder: '5511999999999',
	description:
		'Phone number with country code (formatting is removed), a group ID ending in @g.us, or the contact ID of the selected channel',
};

const text = (description: string): INodeProperties => ({
	displayName: 'Text',
	name: 'text',
	type: 'string',
	typeOptions: { rows: 3 },
	required: true,
	default: '',
	description,
});

const mediaUrl: INodeProperties = {
	displayName: 'File URL',
	name: 'url',
	type: 'string',
	required: true,
	default: '',
	placeholder: 'https://example.com/file.png',
	description: 'Public URL of the file to send',
};

const caption: INodeProperties = {
	displayName: 'Caption',
	name: 'caption',
	type: 'string',
	default: '',
};

const footer: INodeProperties = {
	displayName: 'Footer',
	name: 'footer',
	type: 'string',
	default: '',
};

export const fieldProperties: INodeProperties[] = [
	{ ...channel, displayOptions: { show: { resource: ['message'], operation: SEND_OPS } } },
	{ ...channel, displayOptions: show('presence', ['set']) },
	{ ...recipient, displayOptions: { show: { resource: ['message'], operation: SEND_OPS } } },
	{ ...recipient, displayOptions: show('presence', ['set']) },

	{ ...text('Message text'), displayOptions: show('message', ['sendText']) },

	{ ...mediaUrl, displayOptions: show('message', ['sendImage', 'sendVideo', 'sendAudio', 'sendDocument']) },
	{ ...caption, displayOptions: show('message', ['sendImage', 'sendVideo', 'sendDocument']) },
	{
		displayName: 'MIME Type',
		name: 'mimetype',
		type: 'string',
		required: true,
		default: 'application/pdf',
		displayOptions: show('message', ['sendDocument']),
	},
	{
		displayName: 'File Name',
		name: 'fileName',
		type: 'string',
		default: '',
		placeholder: 'invoice.pdf',
		displayOptions: show('message', ['sendDocument']),
	},

	{
		displayName: 'Header',
		name: 'header',
		type: 'string',
		required: true,
		default: '',
		displayOptions: show('message', ['sendButtons']),
	},
	{ ...text('Body text shown above the buttons'), displayOptions: show('message', ['sendButtons']) },
	{ ...footer, displayOptions: show('message', ['sendButtons', 'sendList']) },
	{
		displayName: 'Buttons',
		name: 'buttons',
		type: 'fixedCollection',
		typeOptions: { multipleValues: true, maxValue: 3 },
		default: {},
		placeholder: 'Add Button',
		displayOptions: show('message', ['sendButtons']),
		options: [
			{
				displayName: 'Button',
				name: 'button',
				values: [
					{ displayName: 'ID', name: 'id', type: 'string', default: '', description: 'Returned when the contact taps it' },
					{ displayName: 'Text', name: 'text', type: 'string', default: '' },
				],
			},
		],
	},

	{
		displayName: 'Button Text',
		name: 'buttonText',
		type: 'string',
		required: true,
		default: 'Options',
		description: 'Label of the button that opens the list',
		displayOptions: show('message', ['sendList']),
	},
	{ ...text('Body text of the list message'), displayOptions: show('message', ['sendList']) },
	{
		displayName: 'Title',
		name: 'title',
		type: 'string',
		default: '',
		displayOptions: show('message', ['sendList']),
	},
	{
		displayName: 'Sections',
		name: 'sections',
		type: 'fixedCollection',
		typeOptions: { multipleValues: true },
		default: {},
		placeholder: 'Add Section',
		displayOptions: show('message', ['sendList']),
		options: [
			{
				displayName: 'Section',
				name: 'section',
				values: [
					{ displayName: 'Title', name: 'title', type: 'string', default: '' },
					{
						displayName: 'Rows',
						name: 'rows',
						type: 'fixedCollection',
						typeOptions: { multipleValues: true },
						default: {},
						placeholder: 'Add Row',
						options: [
							{
								displayName: 'Row',
								name: 'row',
								values: [
									{ displayName: 'Row ID', name: 'rowId', type: 'string', default: '' },
									{ displayName: 'Title', name: 'title', type: 'string', default: '' },
									{ displayName: 'Description', name: 'description', type: 'string', default: '' },
								],
							},
						],
					},
				],
			},
		],
	},

	{
		displayName: 'Latitude',
		name: 'latitude',
		type: 'number',
		typeOptions: { numberPrecision: 7 },
		required: true,
		default: 0,
		displayOptions: show('message', ['sendLocation']),
	},
	{
		displayName: 'Longitude',
		name: 'longitude',
		type: 'number',
		typeOptions: { numberPrecision: 7 },
		required: true,
		default: 0,
		displayOptions: show('message', ['sendLocation']),
	},
	{
		displayName: 'Place Name',
		name: 'name',
		type: 'string',
		default: '',
		displayOptions: show('message', ['sendLocation']),
	},
	{
		displayName: 'Address',
		name: 'address',
		type: 'string',
		default: '',
		displayOptions: show('message', ['sendLocation']),
	},

	{
		displayName: 'Message ID',
		name: 'msgId',
		type: 'string',
		required: true,
		default: '',
		description: 'ID of the message to react to',
		displayOptions: show('message', ['react']),
	},
	{
		displayName: 'Emoji',
		name: 'text',
		type: 'string',
		required: true,
		default: '',
		description: 'Emoji to react with. Empty removes the reaction.',
		displayOptions: show('message', ['react']),
	},
	{
		displayName: 'Message ID',
		name: 'messageId',
		type: 'string',
		required: true,
		default: '',
		displayOptions: show('message', ['markRead']),
	},

	{
		displayName: 'Status',
		name: 'status',
		type: 'options',
		options: [
			{ name: 'Offline', value: 'unavailable' },
			{ name: 'Online', value: 'available' },
			{ name: 'Paused', value: 'paused' },
			{ name: 'Recording Audio', value: 'recording' },
			{ name: 'Typing', value: 'composing' },
		],
		default: 'composing',
		displayOptions: show('presence', ['set']),
	},

	{
		displayName: 'Phone Number',
		name: 'number',
		type: 'string',
		required: true,
		default: '',
		placeholder: '5511999999999',
		displayOptions: show('contact', ['checkNumber']),
	},
];

/** Parâmetros que cada operação lê, para o `execute` não pedir campo escondido. */
export const PARAMS: Record<string, string[]> = {
	'message/sendText': ['provider', 'to', 'text'],
	'message/sendImage': ['provider', 'to', 'url', 'caption'],
	'message/sendVideo': ['provider', 'to', 'url', 'caption'],
	'message/sendAudio': ['provider', 'to', 'url'],
	'message/sendDocument': ['provider', 'to', 'url', 'mimetype', 'fileName', 'caption'],
	'message/sendButtons': ['provider', 'to', 'header', 'text', 'footer', 'buttons'],
	'message/sendList': ['provider', 'to', 'buttonText', 'text', 'title', 'footer', 'sections'],
	'message/sendLocation': ['provider', 'to', 'latitude', 'longitude', 'name', 'address'],
	'message/react': ['provider', 'to', 'msgId', 'text'],
	'message/markRead': ['messageId'],
	'presence/set': ['provider', 'to', 'status'],
	'contact/checkNumber': ['number'],
	'instance/getStatus': [],
	'instance/getQr': [],
};
