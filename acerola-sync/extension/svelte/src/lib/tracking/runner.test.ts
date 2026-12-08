import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { CustomSite } from '$lib/api/types';
import type { ContentScriptContext } from 'wxt/utils/content-script-context';

const sendMessage = vi.fn(async (_message: unknown) => ({ status: 'unresolved' }));
const setFab = vi.fn(async (_options: unknown) => undefined);
const removeDock = vi.fn();

vi.mock('wxt/browser', () => ({
	browser: {
		runtime: {
			getURL: (path: string) => `chrome-extension://acerola${path}`,
			onMessage: { addListener: vi.fn() }
		}
	}
}));
vi.mock('wxt/utils/storage', () => ({ storage: { getItem: vi.fn(async () => null) } }));
vi.mock('$lib/messaging', () => ({ sendMessage: (message: unknown) => sendMessage(message) }));
vi.mock('./toast', () => ({
	setFab: (options: unknown) => setFab(options),
	showToast: vi.fn(async () => undefined),
	dismissToast: vi.fn(() => false),
	removeDock: () => removeDock()
}));

const { isCustomSite, startTracking } = await import('./runner');
const { createCustomAdapter } = await import('./sites/custom');

/** Same contract as WXT's `ContentScriptContext`: timers stop once the context is invalidated. */
function fakeContext() {
	let valid = true;
	const listeners: (() => void)[] = [];
	const ctx = {
		get isValid() {
			return valid;
		},
		onInvalidated: (listener: () => void) => void listeners.push(listener),
		setInterval: (handler: () => void, ms: number) => {
			const id = setInterval(() => valid && handler(), ms);
			listeners.push(() => clearInterval(id));
			return id;
		},
		setTimeout: (handler: () => void, ms: number) => {
			const id = setTimeout(() => valid && handler(), ms);
			listeners.push(() => clearTimeout(id));
			return id;
		},
		invalidate() {
			valid = false;
			listeners.forEach((listener) => listener());
		}
	};
	return ctx as unknown as ContentScriptContext & { invalidate: () => void };
}

const site: CustomSite = {
	id: '1',
	name: 'AnimeFire',
	mediaType: 'ANIME',
	matchPattern: 'https://animefire.one/*',
	urlPattern: '/(?<id>[\\w-]{11})/(?<progress>\\d+)',
	titleSelector: null,
	enabled: true
};

describe('runner — botão fixo', () => {
	beforeEach(() => {
		vi.useFakeTimers();
		vi.clearAllMocks();
	});
	afterEach(() => vi.useRealTimers());

	it('reconhece site personalizado pelo id', () => {
		expect(isCustomSite(createCustomAdapter(site))).toBe(true);
		expect(isCustomSite({ id: 'mangadex' })).toBe(false);
	});

	it('em site personalizado aparece em qualquer página e abre a extensão', async () => {
		// A page that is not an episode: the button still shows.
		startTracking(createCustomAdapter(site), fakeContext());
		await vi.waitFor(() => expect(setFab).toHaveBeenCalled());

		const options = setFab.mock.calls.at(-1)![0] as { label: string; onClick: () => void };
		expect(options).not.toBeNull();
		expect(options.label).toMatch(/Abrir o Acerola Sync|Open Acerola Sync/);
		options.onClick();
		expect(sendMessage).toHaveBeenCalledWith({ type: 'open:popup' });
	});

	it('com a extensão atualizada, para de chamar a extensão e tira o botão da página', async () => {
		const ctx = fakeContext();
		startTracking(createCustomAdapter(site), ctx);
		await vi.waitFor(() => expect(setFab).toHaveBeenCalled());
		setFab.mockClear();

		ctx.invalidate();
		history.pushState(null, '', '/outra-pagina');
		await vi.advanceTimersByTimeAsync(5000);

		expect(removeDock).toHaveBeenCalled();
		expect(setFab).not.toHaveBeenCalled();
	});
});
