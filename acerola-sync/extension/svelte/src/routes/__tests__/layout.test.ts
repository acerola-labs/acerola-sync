import { render, screen } from '@testing-library/svelte';
import { userEvent } from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { m } from '$lib/paraglide/messages';

const mocks = vi.hoisted(() => {
	/** Empty component that records each time it mounts (the pages have their own tests). */
	const page = (name: string) => ({ default: () => void mocks.mounted.push(name) });
	const mocks = {
		mounted: [] as string[],
		page,
		notifications: null as unknown,
		onNotifications: undefined as undefined | ((items: unknown) => void),
		app: {} as Record<string, unknown>
	};
	return mocks;
});

vi.mock('$lib/state/app.svelte', () => ({
	app: mocks.app,
	isTopRoute: (name: string) =>
		['list', 'releases', 'search', 'activity', 'settings'].includes(name)
}));
vi.mock('$lib/hooks/theme/use-theme.svelte', () => ({ initTheme: vi.fn() }));
vi.mock('wxt/utils/storage', () => ({
	storage: {
		getItem: async () => mocks.notifications,
		watch: (_key: string, callback: (items: unknown) => void) => {
			mocks.onNotifications = callback;
			return () => {};
		}
	}
}));
vi.mock('../home/page.svelte', () => mocks.page('home'));
vi.mock('../releases/page.svelte', () => mocks.page('releases'));
vi.mock('../search/page.svelte', () => mocks.page('search'));
vi.mock('../activity/page.svelte', () => mocks.page('activity'));
vi.mock('../settings/page.svelte', () => mocks.page('settings'));
vi.mock('../media/page.svelte', () => mocks.page('media'));
vi.mock('../link/page.svelte', () => mocks.page('link'));
vi.mock('../login/page.svelte', () => mocks.page('login'));
vi.mock('../notifications/page.svelte', () => mocks.page('notifications'));

import Layout from '../layout.svelte';

const nav = () => screen.queryByRole('button', { name: m['sync.nav.activity']() });
const dot = () => document.querySelector('[data-unread-dot]');

describe('Layout', () => {
	beforeEach(() => {
		mocks.mounted.length = 0;
		mocks.notifications = null;
		Object.assign(mocks.app, {
			ready: true,
			session: { token: 't', user: { name: 'vinicius', avatarUrl: null } },
			api: {},
			route: { name: 'list' },
			underRoute: 'list',
			failure: null,
			attempt: 0,
			init: vi.fn(),
			open: vi.fn(),
			push: vi.fn(),
			back: vi.fn(),
			retryScreen: vi.fn(),
			openFullPage: vi.fn()
		});
	});

	it('inicia no modo recebido e mostra a tela da rota', () => {
		render(Layout, { props: { mode: 'popup' } });
		expect(mocks.app.init).toHaveBeenCalledWith('popup');
		expect(mocks.mounted).toEqual(['home']);
	});

	it('sem sessão mostra só o login', () => {
		mocks.app.session = null;
		render(Layout, { props: { mode: 'popup' } });
		expect(mocks.mounted).toEqual(['login']);
		expect(nav()).toBeNull();
	});

	it('antes de carregar não mostra tela nenhuma', () => {
		mocks.app.ready = false;
		render(Layout, { props: { mode: 'page' } });
		expect(mocks.mounted).toEqual([]);
	});

	it('a barra troca de aba e some dentro de uma obra no popup', async () => {
		const first = render(Layout, { props: { mode: 'popup' } });
		await userEvent.click(nav()!);
		expect(mocks.app.open).toHaveBeenCalledWith('activity');
		first.unmount();

		mocks.app.route = { name: 'media', mediaId: 1 };
		render(Layout, { props: { mode: 'popup' } });
		expect(mocks.mounted.at(-1)).toBe('media');
		expect(nav()).toBeNull();
	});

	it('na página cheia a obra abre num painel sobre a tela de baixo', async () => {
		mocks.app.route = { name: 'media', mediaId: 1 };
		mocks.app.underRoute = 'search';
		render(Layout, { props: { mode: 'page' } });
		expect([...mocks.mounted].sort()).toEqual(['media', 'search']);
		await userEvent.click(screen.getByRole('button', { name: m['sync.common.back']() }));
		expect(mocks.app.back).toHaveBeenCalled();
	});

	it('a tela de erro esconde a tela e a navegação', () => {
		mocks.app.failure = { kind: 'offline' };
		render(Layout, { props: { mode: 'page' } });
		expect(mocks.mounted).toEqual([]);
		expect(nav()).toBeNull();
	});

	it('o sino marca aviso não lido e acompanha o que muda', async () => {
		mocks.notifications = [{ read: true }, { read: false }];
		render(Layout, { props: { mode: 'popup' } });
		await vi.waitFor(() => expect(dot()).not.toBeNull());
		mocks.onNotifications!([{ read: true }]);
		await vi.waitFor(() => expect(dot()).toBeNull());
		mocks.onNotifications!([{ read: false }]);
		await vi.waitFor(() => expect(dot()).not.toBeNull());
		mocks.onNotifications!(null);
		await vi.waitFor(() => expect(dot()).toBeNull());
	});

	it('o sino abre os avisos', async () => {
		render(Layout, { props: { mode: 'popup' } });
		await userEvent.click(screen.getByRole('button', { name: m['sync.notifications.open']() }));
		expect(mocks.app.push).toHaveBeenCalledWith({ name: 'notifications' });
	});
});
