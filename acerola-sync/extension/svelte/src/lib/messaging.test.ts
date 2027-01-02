import { beforeEach, describe, expect, it, vi } from 'vitest';

type Listener = (message: unknown, sender: unknown, sendResponse: (value: unknown) => void) => true;

const runtime = vi.hoisted(() => ({
	listeners: [] as unknown[],
	sendMessage: vi.fn(async () => 'answer')
}));
vi.mock('wxt/browser', () => ({
	browser: {
		runtime: {
			sendMessage: runtime.sendMessage,
			onMessage: { addListener: (listener: unknown) => runtime.listeners.push(listener) }
		}
	}
}));

import { onMessage, sendMessage } from './messaging';

/** Delivers a message to the registered router and waits for its answer. */
function deliver(message: unknown) {
	const listener = runtime.listeners.at(-1) as Listener;
	let keptOpen: unknown;
	const answer = new Promise((resolve) => {
		keptOpen = listener(message, {}, resolve);
	});
	return { answer, keptOpen };
}

describe('messaging', () => {
	beforeEach(() => {
		runtime.listeners.length = 0;
	});

	it('manda a mensagem e devolve a resposta', async () => {
		const message = { type: 'open:popup' } as const;
		expect(await sendMessage(message)).toBe('answer');
		expect(runtime.sendMessage).toHaveBeenCalledWith(message);
	});

	it('responde com o valor do handler, síncrono ou não, e mantém o canal aberto', async () => {
		onMessage((message) => message.type);
		const { answer, keptOpen } = deliver({ type: 'open:popup' });
		expect(keptOpen).toBe(true);
		expect(await answer).toBe('open:popup');

		onMessage(async () => ({ status: 'logged-out' }));
		expect(await deliver({}).answer).toEqual({ status: 'logged-out' });
	});

	it('erro do handler vira resposta de erro', async () => {
		onMessage(() => {
			throw new Error('quebrou');
		});
		expect(await deliver({}).answer).toEqual({ status: 'error', message: 'quebrou' });

		onMessage(() => Promise.reject('texto'));
		expect(await deliver({}).answer).toEqual({ status: 'error', message: 'texto' });
	});
});
