import { beforeEach, describe, expect, it, vi } from 'vitest';
import { STORAGE_KEYS } from '$lib/constants/storage-keys';
import { m } from '$lib/paraglide/messages';

const mocks = vi.hoisted(() => ({
	stored: new Map<string, unknown>(),
	api: {
		customSites: vi.fn(async () => [] as unknown[]),
		resolve: vi.fn(async () => null as unknown),
		logout: vi.fn(async () => {})
	},
	browser: {
		runtime: { connect: vi.fn(), getURL: (path: string) => `chrome-extension://id${path}` },
		tabs: {
			query: vi.fn(async () => [{ id: 9 }]),
			sendMessage: vi.fn(async () => null as unknown),
			create: vi.fn(async () => {})
		}
	},
	toast: { error: vi.fn(), dismiss: vi.fn() }
}));

vi.mock('wxt/utils/storage', () => ({
	storage: {
		getItem: async (key: string) => mocks.stored.get(key) ?? null,
		setItem: async (key: string, value: unknown) => void mocks.stored.set(key, value),
		removeItem: async (key: string) => void mocks.stored.delete(key)
	}
}));
vi.mock('wxt/browser', () => ({ browser: mocks.browser }));
vi.mock('svelte-sonner', () => ({ toast: mocks.toast }));
vi.mock('$lib/api/client', async (original) => ({
	...(await original<typeof import('$lib/api/client')>()),
	createApi: () => mocks.api
}));

const SESSION = {
	token: 'tok',
	user: { id: 1, name: 'vinicius', avatarUrl: null, siteUrl: null }
};

/** The state lives in the module: every test loads a new copy of it. */
async function load() {
	vi.resetModules();
	const { app, PENDING_MEDIA_TTL_MS } = await import('./app.svelte');
	const { ApiError } = await import('$lib/api/client');
	return { app, ApiError, PENDING_MEDIA_TTL_MS };
}

function visit(search: string) {
	history.replaceState({}, '', `/${search}`);
}

function saveLogin() {
	mocks.stored.set(STORAGE_KEYS.serverUrl, 'https://sync.test');
	mocks.stored.set(STORAGE_KEYS.session, SESSION);
}

beforeEach(() => {
	mocks.stored.clear();
	visit('');
});

describe('app.init', () => {
	const link = { site: 'netflix', identifier: '1', title: 'Obra', mediaType: 'ANIME' };
	const linkParam = `link=${encodeURIComponent(JSON.stringify(link))}`;

	it('abre a última aba usada', async () => {
		mocks.stored.set(STORAGE_KEYS.lastPage, 'releases');
		const { app } = await load();
		expect(app.ready).toBe(false);
		await app.init();
		expect(app.ready).toBe(true);
		expect(app.route).toEqual({ name: 'releases' });
	});

	it('ignora uma última aba que não existe mais', async () => {
		mocks.stored.set(STORAGE_KEYS.lastPage, 'removed');
		const { app } = await load();
		await app.init();
		expect(app.route).toEqual({ name: 'list' });
	});

	it('vincular vence site, obra e última aba', async () => {
		mocks.stored.set(STORAGE_KEYS.lastPage, 'releases');
		visit(`?${linkParam}&site=new&media=7`);
		const { app } = await load();
		await app.init('page');
		expect(app.route).toEqual({ name: 'link', request: link });
	});

	it('site vence obra, e obra vence a última aba', async () => {
		mocks.stored.set(STORAGE_KEYS.lastPage, 'releases');
		visit('?site=new&media=7');
		const first = await load();
		await first.app.init('page');
		expect(first.app.route).toEqual({ name: 'settings' });

		visit('?media=7');
		const second = await load();
		await second.app.init('page');
		expect(second.app.route).toEqual({ name: 'media', mediaId: 7 });
	});

	it('vínculo com JSON quebrado não impede de abrir', async () => {
		visit('?link=%7Bquebrado');
		const { app } = await load();
		await app.init('page');
		expect(app.route).toEqual({ name: 'list' });
	});

	it('obra pedida pelo aviso do site abre no popup uma vez só', async () => {
		mocks.stored.set(STORAGE_KEYS.pendingMedia, { mediaId: 5, at: Date.now() });
		const { app } = await load();
		await app.init('popup');
		expect(app.route).toEqual({ name: 'media', mediaId: 5 });
		expect(mocks.stored.has(STORAGE_KEYS.pendingMedia)).toBe(false);
	});

	it('pedido vencido é descartado, e a página cheia não o consome', async () => {
		const { app, PENDING_MEDIA_TTL_MS } = await load();
		const old = { mediaId: 5, at: Date.now() - PENDING_MEDIA_TTL_MS - 1 };
		mocks.stored.set(STORAGE_KEYS.pendingMedia, old);
		await app.init('page');
		expect(mocks.stored.get(STORAGE_KEYS.pendingMedia)).toEqual(old);
		await app.init('popup');
		expect(app.route).toEqual({ name: 'list' });
		expect(mocks.stored.has(STORAGE_KEYS.pendingMedia)).toBe(false);
	});

	it('com sessão, guarda os sites personalizados e acha a obra da aba', async () => {
		saveLogin();
		const page = {
			site: 'netflix',
			identifier: '1',
			title: 'Obra',
			mediaType: 'ANIME',
			anilistId: null
		};
		const resolved = { media: { id: 3 } };
		mocks.api.customSites.mockResolvedValueOnce([{ id: 1 }]);
		mocks.browser.tabs.sendMessage.mockResolvedValueOnce(page);
		mocks.api.resolve.mockResolvedValueOnce(resolved);
		const { app } = await load();
		await app.init('popup');
		await vi.waitFor(() => expect(app.here).toEqual({ page, resolved }));
		expect(mocks.stored.get(STORAGE_KEYS.customSites)).toEqual([{ id: 1 }]);
	});

	it('aba sem content script deixa a obra da aba vazia', async () => {
		saveLogin();
		mocks.browser.tabs.sendMessage.mockRejectedValueOnce(new Error('no receiver'));
		const { app } = await load();
		await app.init('popup');
		await vi.waitFor(() => expect(mocks.browser.tabs.sendMessage).toHaveBeenCalled());
		expect(app.here).toBeNull();
		expect(mocks.toast.error).not.toHaveBeenCalled();
	});

	it('a página cheia não pergunta nada à aba nem avisa o background', async () => {
		saveLogin();
		const { app } = await load();
		await app.init('page');
		expect(mocks.browser.tabs.query).not.toHaveBeenCalled();
		expect(mocks.browser.runtime.connect).not.toHaveBeenCalled();
	});
});

describe('navegação', () => {
	it('push empilha e back volta; sem histórico, back vai para a lista', async () => {
		const { app } = await load();
		app.open('releases');
		app.push({ name: 'media', mediaId: 1 });
		app.push({ name: 'media', mediaId: 2 });
		app.back();
		expect(app.route).toEqual({ name: 'media', mediaId: 1 });
		app.back();
		expect(app.route).toEqual({ name: 'releases' });
		app.back();
		expect(app.route).toEqual({ name: 'list' });
	});

	it('trocar de aba limpa o histórico e lembra a aba', async () => {
		const { app } = await load();
		app.push({ name: 'media', mediaId: 1 });
		app.open('activity');
		expect(mocks.stored.get(STORAGE_KEYS.lastPage)).toBe('activity');
		app.back();
		expect(app.route).toEqual({ name: 'list' });
	});

	it('sabe qual aba e qual tela estão por baixo da obra', async () => {
		const { app } = await load();
		app.open('search');
		app.push({ name: 'notifications' });
		app.push({ name: 'media', mediaId: 1 });
		app.push({ name: 'media', mediaId: 2 });
		expect(app.topRoute).toBe('search');
		expect(app.underRoute).toBe('notifications');
	});

	it('abre a página cheia com os parâmetros', async () => {
		const { app } = await load();
		await app.init('page');
		await app.openFullPage('?site=new');
		expect(mocks.browser.tabs.create).toHaveBeenCalledWith({
			url: 'chrome-extension://id/app.html?site=new'
		});
	});
});

describe('erros', () => {
	it('sessão inválida desloga e avisa', async () => {
		saveLogin();
		const { app, ApiError } = await load();
		await app.init('page');
		await app.handleError(new ApiError(401, 'unauthorized', 'x'));
		expect(app.session).toBeNull();
		expect(app.api).toBeNull();
		expect(mocks.stored.has(STORAGE_KEYS.session)).toBe(false);
		expect(mocks.toast.error).toHaveBeenCalledWith(m['sync.errors.sessionExpired']());
	});

	it('servidor fora do ar tem aviso próprio; o resto mostra a mensagem', async () => {
		const { app, ApiError } = await load();
		await app.handleError(new ApiError(0, 'network', 'fetch failed'));
		expect(mocks.toast.error).toHaveBeenLastCalledWith(m['sync.errors.serverOffline']());
		await app.handleError(new ApiError(500, 'http', 'quebrou'));
		expect(mocks.toast.error).toHaveBeenLastCalledWith('quebrou');
		await app.handleError('texto');
		expect(mocks.toast.error).toHaveBeenLastCalledWith('texto');
	});

	it('com a tela de erro no ar, outras falhas ficam em silêncio', async () => {
		vi.spyOn(console, 'warn').mockImplementation(() => {});
		const { app, ApiError } = await load();
		await app.failScreen(new ApiError(0, 'network', 'x'));
		expect(app.failure).not.toBeNull();
		expect(mocks.toast.dismiss).toHaveBeenCalled();
		await app.handleError(new ApiError(500, 'http', 'x'));
		expect(mocks.toast.error).not.toHaveBeenCalled();
	});

	it('tentar de novo tira a tela de erro e remonta a tela', async () => {
		vi.spyOn(console, 'warn').mockImplementation(() => {});
		const { app } = await load();
		await app.failScreen(new Error('x'));
		const before = app.attempt;
		app.retryScreen();
		expect(app.failure).toBeNull();
		expect(app.attempt).toBe(before + 1);
	});

	it('navegar também tira a tela de erro', async () => {
		vi.spyOn(console, 'warn').mockImplementation(() => {});
		const { app } = await load();
		await app.failScreen(new Error('x'));
		app.open('list');
		expect(app.failure).toBeNull();
	});

	it('sessão inválida ao carregar a tela desloga em vez de mostrar a tela de erro', async () => {
		saveLogin();
		const { app, ApiError } = await load();
		await app.init('page');
		await app.failScreen(new ApiError(401, 'unauthorized', 'x'));
		expect(app.failure).toBeNull();
		expect(app.session).toBeNull();
	});
});

describe('login e logout', () => {
	it('login guarda servidor e sessão e abre a lista', async () => {
		const { app } = await load();
		app.push({ name: 'notifications' });
		await app.login('https://sync.test', SESSION);
		expect(app.api).not.toBeNull();
		expect(app.route).toEqual({ name: 'list' });
		expect(mocks.stored.get(STORAGE_KEYS.serverUrl)).toBe('https://sync.test');
		expect(mocks.stored.get(STORAGE_KEYS.session)).toEqual(SESSION);
		expect(mocks.api.customSites).toHaveBeenCalled();
	});

	it('logout limpa a sessão mesmo se o servidor recusar', async () => {
		saveLogin();
		mocks.api.logout.mockRejectedValueOnce(new Error('offline'));
		const { app } = await load();
		await app.init('page');
		await app.logout();
		expect(app.session).toBeNull();
		expect(app.serverUrl).toBe('https://sync.test');
		expect(mocks.stored.has(STORAGE_KEYS.session)).toBe(false);
	});
});
