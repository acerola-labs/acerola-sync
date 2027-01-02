import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { CustomSite } from '$lib/api/types';
import type { ExtensionMessage } from '$lib/messaging';
import { STORAGE_KEYS } from '$lib/constants/storage-keys';
import { makeEntryWithMedia } from '../../../tests/fixtures/media';

const mocks = vi.hoisted(() => {
	const event = () => {
		const listeners: ((...args: never[]) => unknown)[] = [];
		return {
			addListener: (listener: (...args: never[]) => unknown) => void listeners.push(listener),
			fire: (...args: unknown[]) =>
				listeners.map((listener) => listener(...(args as never[])))
		};
	};
	const registered: { id: string }[] = [];
	return {
		stored: new Map<string, unknown>(),
		watchers: new Map<string, () => void>(),
		registered,
		api: {
			resolve: vi.fn(),
			track: vi.fn(),
			entries: vi.fn(async (_query: { status: string }) => [] as unknown[])
		},
		browser: {
			runtime: {
				getURL: (path: string) => `chrome-extension://id${path}`,
				onMessage: event(),
				onInstalled: event(),
				onStartup: event(),
				onConnect: event()
			},
			alarms: { create: vi.fn(async () => {}), onAlarm: event() },
			notifications: {
				create: vi.fn(async () => {}),
				clear: vi.fn(async () => {}),
				onClicked: event()
			},
			permissions: { contains: vi.fn(async () => true), onAdded: event() },
			scripting: {
				getRegisteredContentScripts: vi.fn(async () => registered),
				unregisterContentScripts: vi.fn(async () => {}),
				registerContentScripts: vi.fn(async () => {})
			},
			action: {
				openPopup: vi.fn(async () => {}),
				setBadgeText: vi.fn(async () => {}),
				setBadgeBackgroundColor: vi.fn(async () => {}),
				setTitle: vi.fn(async () => {})
			},
			tabs: { create: vi.fn(async () => {}) }
		}
	};
});
const { stored, api, browser } = mocks;

vi.mock('wxt/browser', () => ({ browser: mocks.browser }));
vi.mock('wxt/utils/storage', () => ({
	storage: {
		getItem: async (key: string) => mocks.stored.get(key) ?? null,
		setItem: async (key: string, value: unknown) => void mocks.stored.set(key, value),
		removeItem: async (key: string) => void mocks.stored.delete(key),
		watch: (key: string, callback: () => void) => void mocks.watchers.set(key, callback)
	}
}));
vi.mock('$lib/api/client', async (original) => ({
	...(await original<typeof import('$lib/api/client')>()),
	createApi: () => mocks.api
}));

import { ApiError } from '$lib/api/client';
import background from '../background';

vi.spyOn(console, 'info').mockImplementation(() => {});
background.main();

const page = {
	site: 'mangadex',
	identifier: 'csm',
	title: 'Chainsaw Man',
	progress: 12,
	mediaType: 'MANGA' as const,
	url: 'https://mangadex.org/chapter/1'
};
const customSite: CustomSite = {
	id: '7',
	name: 'Leitor',
	mediaType: 'MANGA',
	matchPattern: 'https://leitor.test/*',
	urlPattern: '/(?<id>\\w+)/(?<progress>\\d+)',
	titleSelector: null,
	enabled: true
};

function send(message: ExtensionMessage) {
	return new Promise<unknown>((resolve) => {
		browser.runtime.onMessage.fire(message, {}, resolve);
	});
}

beforeEach(() => {
	stored.clear();
	mocks.registered.length = 0;
	stored.set(STORAGE_KEYS.serverUrl, 'https://sync.test');
	stored.set(STORAGE_KEYS.session, { token: 't', user: { id: 1, name: 'v' } });
});

describe('background — identificar a página', () => {
	it('devolve a obra achada, ou que não achou', async () => {
		const resolved = { media: { id: 1 }, entry: null };
		api.resolve.mockResolvedValueOnce(resolved);
		expect(await send({ type: 'track:resolve', page })).toEqual({
			status: 'resolved',
			resolved
		});
		expect(api.resolve).toHaveBeenCalledWith({
			site: 'mangadex',
			identifier: 'csm',
			title: 'Chainsaw Man',
			mediaType: 'MANGA',
			anilistId: undefined
		});
		api.resolve.mockResolvedValueOnce(null);
		expect(await send({ type: 'track:resolve', page })).toEqual({ status: 'unresolved' });
	});

	it('site desligado ou sem sessão não chama o servidor', async () => {
		stored.set(STORAGE_KEYS.disabledSites, ['mangadex']);
		expect(await send({ type: 'track:resolve', page })).toEqual({ status: 'disabled' });
		stored.delete(STORAGE_KEYS.disabledSites);
		stored.delete(STORAGE_KEYS.session);
		expect(await send({ type: 'track:resolve', page })).toEqual({ status: 'logged-out' });
		expect(api.resolve).not.toHaveBeenCalled();
	});

	it('sessão recusada é apagada; outro erro volta com a mensagem', async () => {
		api.resolve.mockRejectedValueOnce(new ApiError(500, 'http', 'quebrou'));
		expect(await send({ type: 'track:resolve', page })).toEqual({
			status: 'error',
			message: 'quebrou'
		});
		expect(stored.has(STORAGE_KEYS.session)).toBe(true);

		api.resolve.mockRejectedValueOnce(new ApiError(401, 'unauthorized', 'x'));
		expect(await send({ type: 'track:resolve', page })).toEqual({ status: 'logged-out' });
		expect(stored.has(STORAGE_KEYS.session)).toBe(false);
	});
});

describe('background — marcar o progresso', () => {
	it('marca e confere de novo o número do ícone', async () => {
		const result = { applied: true, skipReason: null, saved: null };
		api.track.mockResolvedValueOnce(result);
		expect(await send({ type: 'track:progress', page, mediaId: 5 })).toEqual({
			status: 'tracked',
			result
		});
		expect(api.track).toHaveBeenCalledWith({
			site: 'mangadex',
			mediaId: 5,
			progress: 12,
			url: page.url
		});
		await vi.waitFor(() => expect(browser.action.setBadgeText).toHaveBeenCalled());
	});

	it('sem sessão não marca; sessão recusada é apagada', async () => {
		api.track.mockRejectedValueOnce(new ApiError(401, 'unauthorized', 'x'));
		expect(await send({ type: 'track:progress', page, mediaId: 5 })).toEqual({
			status: 'logged-out'
		});
		expect(stored.has(STORAGE_KEYS.session)).toBe(false);
		expect(await send({ type: 'track:progress', page, mediaId: 5 })).toEqual({
			status: 'logged-out'
		});
		expect(api.track).toHaveBeenCalledTimes(1);
	});
});

describe('background — abrir telas', () => {
	it('a obra abre no popup; se o navegador não deixa, na página cheia', async () => {
		await send({ type: 'open:media', mediaId: 9 });
		expect(stored.get(STORAGE_KEYS.pendingMedia)).toMatchObject({ mediaId: 9 });
		expect(browser.tabs.create).not.toHaveBeenCalled();

		browser.action.openPopup.mockRejectedValueOnce(new Error('not allowed'));
		await send({ type: 'open:media', mediaId: 9 });
		expect(stored.has(STORAGE_KEYS.pendingMedia)).toBe(false);
		expect(browser.tabs.create).toHaveBeenCalledWith({
			url: 'chrome-extension://id/app.html?media=9'
		});
	});

	it('o popup também cai na página cheia', async () => {
		await send({ type: 'open:popup' });
		expect(browser.tabs.create).not.toHaveBeenCalled();
		browser.action.openPopup.mockRejectedValueOnce(new Error('not allowed'));
		await send({ type: 'open:popup' });
		expect(browser.tabs.create).toHaveBeenCalledWith({
			url: 'chrome-extension://id/app.html'
		});
	});

	it('vincular abre a página cheia com o pedido', async () => {
		const request = {
			site: 'netflix',
			identifier: '1',
			title: 'A & B',
			mediaType: 'ANIME' as const
		};
		await send({ type: 'open:link', request });
		const [[{ url }]] = browser.tabs.create.mock.calls as unknown as [[{ url: string }]];
		expect(JSON.parse(new URL(url).searchParams.get('link')!)).toEqual(request);
	});

	it('clicar no aviso do sistema abre a obra; aviso de outro não faz nada', async () => {
		browser.notifications.onClicked.fire('outro:3');
		browser.notifications.onClicked.fire('airing:3:8');
		await vi.waitFor(() =>
			expect(stored.get(STORAGE_KEYS.pendingMedia)).toMatchObject({ mediaId: 3 })
		);
		expect(browser.notifications.clear.mock.calls).toEqual([['airing:3:8']]);
	});
});

describe('background — sites personalizados', () => {
	it('acha só o site ligado que casa com o endereço', async () => {
		stored.set(STORAGE_KEYS.customSites, [
			customSite,
			{ ...customSite, id: '8', enabled: false }
		]);
		expect(
			await send({ type: 'custom-sites:for-url', url: 'https://leitor.test/a/1' })
		).toEqual([customSite]);
		expect(await send({ type: 'custom-sites:for-url', url: 'https://x.test/' })).toEqual([]);
	});

	it('registra de novo só os nossos scripts, e só onde há permissão', async () => {
		mocks.registered.push({ id: 'acerola-custom-1' }, { id: 'other' });
		stored.set(STORAGE_KEYS.customSites, [
			customSite,
			{ ...customSite, id: '8', enabled: false },
			{ ...customSite, id: '9', matchPattern: 'https://negado.test/*' }
		]);
		browser.permissions.contains.mockImplementation(
			(async ({ origins }: { origins: string[] }) =>
				origins[0] === 'https://leitor.test/*') as never
		);
		await send({ type: 'custom-sites:refresh' });
		expect(browser.scripting.unregisterContentScripts).toHaveBeenCalledWith({
			ids: ['acerola-custom-1']
		});
		expect(browser.scripting.registerContentScripts).toHaveBeenCalledWith([
			{
				id: 'acerola-custom-7',
				matches: ['https://leitor.test/*'],
				js: ['content-scripts/custom.js'],
				runAt: 'document_idle',
				persistAcrossSessions: true
			}
		]);
	});

	it('registra ao instalar, ao abrir, ao ganhar permissão e quando a lista muda', async () => {
		const reads = browser.scripting.getRegisteredContentScripts;
		const triggers = [
			() => browser.runtime.onInstalled.fire(),
			() => browser.runtime.onStartup.fire(),
			() => browser.permissions.onAdded.fire(),
			() => mocks.watchers.get(STORAGE_KEYS.customSites)!()
		];
		for (const [index, trigger] of triggers.entries()) {
			trigger();
			await vi.waitFor(() => expect(reads).toHaveBeenCalledTimes(index + 1));
		}
	});
});

describe('background — episódio novo', () => {
	const airing = (nextAiringEpisode: number) =>
		makeEntryWithMedia({ progress: 3 }, { id: 1, nextAiringEpisode, nextAiringAt: null });
	const check = () => browser.alarms.onAlarm.fire({ name: 'airing-check' });
	const badge = () => browser.action.setBadgeText.mock.calls.at(-1) as unknown;

	it('na primeira vez só marca o número; depois avisa o episódio que saiu', async () => {
		api.entries.mockImplementation(async ({ status }) =>
			status === 'CURRENT' ? [airing(5)] : []
		);
		check();
		await vi.waitFor(() => expect(badge()).toEqual([{ text: '1' }]));
		await vi.waitFor(() => expect(stored.has(STORAGE_KEYS.plannedSeen)).toBe(true));
		expect(browser.notifications.create).not.toHaveBeenCalled();

		api.entries.mockImplementation(async ({ status }) =>
			status === 'CURRENT' ? [airing(6)] : []
		);
		check();
		await vi.waitFor(() =>
			expect(browser.notifications.create).toHaveBeenCalledWith(
				'airing:1:5',
				expect.objectContaining({ title: 'Sousou no Frieren' })
			)
		);
		expect(stored.get(STORAGE_KEYS.notifications)).toMatchObject([
			{ id: 'airing:1:5', read: false }
		]);
		api.entries.mockImplementation(async () => []);
	});

	it('confere quando o popup fecha, não quando outra conexão fecha', async () => {
		const port = (name: string) => {
			let close = () => {};
			browser.runtime.onConnect.fire({
				name,
				onDisconnect: { addListener: (listener: () => void) => (close = listener) }
			});
			return () => close();
		};
		port('outra')();
		browser.alarms.onAlarm.fire({ name: 'outro' });
		await new Promise((resolve) => setTimeout(resolve, 10));
		expect(api.entries).not.toHaveBeenCalled();
		port('popup')();
		await vi.waitFor(() => expect(api.entries).toHaveBeenCalled());
	});

	it('sem sessão limpa o número do ícone', async () => {
		stored.delete(STORAGE_KEYS.session);
		check();
		await vi.waitFor(() => expect(badge()).toEqual([{ text: '' }]));
		expect(api.entries).not.toHaveBeenCalled();
	});
});
