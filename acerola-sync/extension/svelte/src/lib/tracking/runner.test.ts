import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { storage } from 'wxt/utils/storage';
import type { CustomSite, Entry } from '$lib/api/types';
import { m } from '$lib/paraglide/messages';
import type { ContentScriptContext } from 'wxt/utils/content-script-context';
import { makeEntry, makeMedia } from '../../../tests/fixtures/media';
import type { SiteAdapter } from './types';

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

const { describePage, isCustomSite, startTracking } = await import('./runner');
const { showToast } = await import('./toast');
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

describe('runner — marcação', () => {
	const pageKey = (url: URL) => /^\/cap\/(\d+)/.exec(url.pathname)?.[1] ?? null;
	const makeAdapter = (overrides: Partial<SiteAdapter> = {}): SiteAdapter => ({
		id: 'mangadex',
		name: 'MangaDex',
		homepage: 'https://mangadex.org',
		mediaType: 'MANGA',
		trigger: 'delay',
		pageKey,
		detect: async (url) => ({
			site: 'mangadex',
			identifier: 'csm',
			title: 'Chainsaw Man',
			progress: Number(pageKey(url)),
			mediaType: 'MANGA',
			url: url.href
		}),
		...overrides
	});
	const media = makeMedia({ id: 8, mediaType: 'MANGA', titleUserPreferred: 'Chainsaw Man' });
	const resolvedWith = (entry: Entry | null, source: 'AUTO' | 'MANUAL' = 'AUTO') => ({
		status: 'resolved',
		resolved: { media, entry, mapping: { source } }
	});
	const saved = (progress: number, pending = false) => ({
		status: 'tracked',
		result: { applied: true, skipReason: null, saved: { progress, pending } }
	});
	const tracked = () =>
		sendMessage.mock.calls
			.map(([message]) => message as { type: string; page: { progress: number } })
			.filter((message) => message.type === 'track:progress')
			.map((message) => message.page.progress);
	const lastToast = () => vi.mocked(showToast).mock.calls.at(-1)?.[0];

	let ctx: ReturnType<typeof fakeContext>;
	function start(
		path: string,
		answers: { resolve: { status: string }; track?: { status: string } },
		overrides: Partial<SiteAdapter> = {}
	) {
		sendMessage.mockImplementation(async (message) =>
			(message as { type: string }).type === 'track:resolve'
				? answers.resolve
				: (answers.track ?? saved(1))
		);
		history.pushState(null, '', path);
		ctx = fakeContext();
		startTracking(makeAdapter(overrides), ctx);
		return vi.advanceTimersByTimeAsync(0);
	}

	beforeEach(() => {
		vi.useFakeTimers();
		vi.clearAllMocks();
		vi.mocked(storage.getItem).mockResolvedValue(null);
	});
	afterEach(() => {
		ctx.invalidate();
		document.body.innerHTML = '';
		vi.useRealTimers();
	});

	it('mangá: avisa que achou e marca depois do tempo na página', async () => {
		await start('/cap/12', { resolve: resolvedWith(null), track: saved(12) });
		expect(lastToast()).toMatchObject({
			title: 'Chainsaw Man',
			message: m['sync.tracking.detected']({
				unit: m['sync.tracking.chapter']({ number: 12 })
			})
		});
		await vi.advanceTimersByTimeAsync(9_000);
		expect(tracked()).toEqual([]);
		await vi.advanceTimersByTimeAsync(2_000);
		expect(tracked()).toEqual([12]);
		expect(lastToast()).toMatchObject({ tone: 'success' });
	});

	it('usa o tempo escolhido nos ajustes', async () => {
		vi.mocked(storage.getItem).mockResolvedValue(3);
		await start('/cap/12', { resolve: resolvedWith(null) });
		await vi.advanceTimersByTimeAsync(3_500);
		expect(tracked()).toEqual([12]);
	});

	it('anime: marca uma vez só, quando o vídeo passa de 85%', async () => {
		const video = document.createElement('video');
		let currentTime = 84;
		Object.defineProperties(video, {
			duration: { get: () => 100 },
			currentTime: { get: () => currentTime }
		});
		document.body.append(video);
		await start('/cap/2', { resolve: resolvedWith(null) }, { trigger: 'video' });
		await vi.advanceTimersByTimeAsync(6_000);
		expect(tracked()).toEqual([]);
		currentTime = 85;
		await vi.advanceTimersByTimeAsync(6_000);
		expect(tracked()).toEqual([2]);
	});

	it('trocar de capítulo cancela o anterior', async () => {
		await start('/cap/1', { resolve: resolvedWith(null) });
		await vi.advanceTimersByTimeAsync(5_000);
		history.pushState(null, '', '/cap/2');
		await vi.advanceTimersByTimeAsync(7_000);
		expect(tracked()).toEqual([]);
		await vi.advanceTimersByTimeAsync(6_000);
		expect(tracked()).toEqual([2]);
	});

	it('o que já foi lido não avisa nem marca', async () => {
		await start('/cap/3', { resolve: resolvedWith(makeEntry({ progress: 3 })) });
		await vi.advanceTimersByTimeAsync(15_000);
		expect(showToast).not.toHaveBeenCalled();
		expect(tracked()).toEqual([]);
	});

	it('site que exige a lista só marca o que está nela ou foi vinculado à mão', async () => {
		await start('/cap/3', { resolve: resolvedWith(null) }, { requireListMatch: true });
		await vi.advanceTimersByTimeAsync(15_000);
		expect(tracked()).toEqual([]);
		ctx.invalidate();
		await start(
			'/cap/4',
			{ resolve: resolvedWith(null, 'MANUAL') },
			{ requireListMatch: true }
		);
		await vi.advanceTimersByTimeAsync(15_000);
		expect(tracked()).toEqual([4]);
	});

	it('obra não encontrada oferece o vínculo', async () => {
		await start('/cap/3', { resolve: { status: 'unresolved' } });
		const toast = lastToast()!;
		expect(toast).toMatchObject({
			title: m['sync.tracking.notFound']({ title: 'Chainsaw Man' }),
			tone: 'warning'
		});
		toast.actions![0].onClick();
		expect(sendMessage).toHaveBeenLastCalledWith({
			type: 'open:link',
			request: {
				site: 'mangadex',
				identifier: 'csm',
				title: 'Chainsaw Man',
				mediaType: 'MANGA'
			}
		});
	});

	it('erro avisa; sem sessão ou com o site desligado, silêncio', async () => {
		await start('/cap/3', { resolve: { status: 'error', message: 'quebrou' } as never });
		expect(lastToast()).toMatchObject({ message: 'quebrou', tone: 'error' });
		vi.mocked(showToast).mockClear();
		for (const [index, status] of ['logged-out', 'disabled'].entries()) {
			ctx.invalidate();
			await start(`/cap/${20 + index}`, { resolve: { status } });
		}
		expect(showToast).not.toHaveBeenCalled();
	});

	it('depois de marcar, mostra o número que o servidor gravou e se ficou pendente', async () => {
		// The server turned the site's absolute episode (54) into the season's (6).
		await start('/cap/54', { resolve: resolvedWith(null), track: saved(6, true) });
		await vi.advanceTimersByTimeAsync(11_000);
		expect(lastToast()).toMatchObject({
			tone: 'warning',
			message: m['sync.tracking.saved.pending']({
				unit: m['sync.tracking.chapter']({ number: 6 })
			})
		});
	});

	it('marcação ignorada pelo servidor não avisa; erro avisa', async () => {
		const skipped = { status: 'tracked', result: { applied: false, saved: null } };
		await start('/cap/5', { resolve: resolvedWith(null), track: skipped });
		await vi.advanceTimersByTimeAsync(11_000);
		expect(showToast).toHaveBeenCalledTimes(1);
		ctx.invalidate();
		await start('/cap/6', {
			resolve: resolvedWith(null),
			track: { status: 'error', message: 'fora do ar' } as never
		});
		await vi.advanceTimersByTimeAsync(11_000);
		expect(lastToast()).toMatchObject({ message: 'fora do ar', tone: 'error' });
	});

	it('página ainda carregando: tenta de novo até achar', async () => {
		const ready = makeAdapter().detect;
		let tries = 0;
		vi.spyOn(console, 'debug').mockImplementation(() => {});
		await start(
			'/cap/7',
			{ resolve: resolvedWith(null) },
			{
				detect: async (url, doc) => {
					tries++;
					if (tries === 1) return null;
					if (tries === 2) throw new Error('not ready');
					return ready(url, doc);
				}
			}
		);
		expect(showToast).not.toHaveBeenCalled();
		await vi.advanceTimersByTimeAsync(3_100);
		expect(showToast).toHaveBeenCalledOnce();
	});

	it('página da obra avisa uma vez se ela está na lista', async () => {
		const overview = async (url: URL) => ({
			site: 'mangadex',
			identifier: 'csm',
			title: 'Chainsaw Man',
			progress: null,
			mediaType: 'MANGA' as const,
			url: url.href
		});
		await start(
			'/obra/csm',
			{ resolve: resolvedWith(makeEntry({ progress: 12 })) },
			{ overview }
		);
		await vi.advanceTimersByTimeAsync(5_000);
		expect(showToast).toHaveBeenCalledOnce();
		expect(lastToast()).toMatchObject({
			id: 'acerola-here',
			tone: 'success',
			message: m['sync.tracking.inList']({ unit: m['sync.tracking.chapter']({ number: 12 }) })
		});
		expect(tracked()).toEqual([]);
	});
});

describe('describePage', () => {
	const current = {
		site: 'mangadex',
		identifier: 'csm',
		title: 'Chainsaw Man',
		progress: null,
		mediaType: 'MANGA' as const,
		url: 'https://mangadex.org/title/csm'
	};
	const answer = (response: { status: string }) => sendMessage.mockResolvedValueOnce(response);

	beforeEach(() => void vi.clearAllMocks());

	it('fora da lista, oferece abrir e corrigir', async () => {
		answer({
			status: 'resolved',
			resolved: { media: makeMedia({ id: 8 }), entry: null }
		} as never);
		const card = (await describePage(current))!;
		expect(card).toMatchObject({ tone: 'info', message: m['sync.tracking.notInList']() });
		card.actions![0].onClick();
		expect(sendMessage).toHaveBeenLastCalledWith({ type: 'open:media', mediaId: 8 });
	});

	it('sem sessão não há cartão; erro mostra a mensagem', async () => {
		answer({ status: 'logged-out' });
		expect(await describePage(current)).toBeNull();
		answer({ status: 'error', message: 'quebrou' } as never);
		expect(await describePage(current)).toMatchObject({ tone: 'error', message: 'quebrou' });
	});
});
