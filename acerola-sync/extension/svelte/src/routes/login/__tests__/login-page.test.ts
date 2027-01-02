import { render, screen } from '@testing-library/svelte';
import { userEvent } from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { STORAGE_KEYS } from '$lib/constants/storage-keys';
import { m } from '$lib/paraglide/messages';

const mocks = vi.hoisted(() => ({
	createApi: vi.fn(),
	api: { health: vi.fn(), authConfig: vi.fn(), login: vi.fn() },
	requestToken: vi.fn(),
	app: { serverUrl: '', login: vi.fn(), handleError: vi.fn() },
	toast: { success: vi.fn(), error: vi.fn() },
	setItem: vi.fn(async () => {})
}));

vi.mock('$lib/api/client', async (original) => ({
	...(await original<typeof import('$lib/api/client')>()),
	createApi: (url: string) => {
		mocks.createApi(url);
		return mocks.api;
	}
}));
vi.mock('$lib/services/anilist-auth.service', () => ({
	getRedirectUrl: () => 'https://abc.chromiumapp.org/',
	requestAnilistToken: mocks.requestToken
}));
vi.mock('$lib/state/app.svelte', () => ({ app: mocks.app }));
vi.mock('svelte-sonner', () => ({ toast: mocks.toast }));
vi.mock('wxt/utils/storage', () => ({
	storage: { getItem: async () => null, setItem: mocks.setItem }
}));

import LoginPage from '../page.svelte';

const user = { id: 1, name: 'vinicius', avatarUrl: null, siteUrl: null };
const urlField = () => screen.getByRole('textbox', { name: m['sync.login.server.url']() });
const loginButton = () => screen.getByRole('button', { name: m['sync.login.button']() });

describe('LoginPage', () => {
	beforeEach(() => {
		mocks.app.serverUrl = '';
		mocks.api.authConfig.mockResolvedValue({ anilistClientId: '123' });
		mocks.api.login.mockResolvedValue({ sessionToken: 'tok', user });
		mocks.requestToken.mockResolvedValue('anilist-token');
	});

	it('sem endereço, avisa e não chama o servidor', async () => {
		render(LoginPage);
		await userEvent.click(loginButton());
		expect(mocks.toast.error).toHaveBeenCalledWith(m['sync.login.missingFields']());
		expect(mocks.createApi).not.toHaveBeenCalled();
	});

	it('entra com o endereço sem espaço nem barra no fim', async () => {
		render(LoginPage);
		await userEvent.type(urlField(), 'https://sync.test//');
		await userEvent.click(loginButton());
		await vi.waitFor(() =>
			expect(mocks.app.login).toHaveBeenCalledWith('https://sync.test', {
				token: 'tok',
				user
			})
		);
		expect(mocks.createApi).toHaveBeenCalledWith('https://sync.test');
		expect(mocks.requestToken).toHaveBeenCalledWith('123');
		expect(mocks.api.login).toHaveBeenCalledWith('anilist-token', 'Chrome');
		expect(mocks.toast.success).toHaveBeenCalledWith(
			m['sync.login.welcome']({ name: 'vinicius' })
		);
	});

	it('login cancelado no AniList não entra e libera o botão', async () => {
		mocks.app.serverUrl = 'https://sync.test';
		mocks.requestToken.mockResolvedValue(null);
		render(LoginPage);
		await userEvent.click(loginButton());
		await vi.waitFor(() =>
			expect(mocks.toast.error).toHaveBeenCalledWith(m['sync.login.cancelled']())
		);
		expect(mocks.api.login).not.toHaveBeenCalled();
		await vi.waitFor(() => expect(loginButton()).toBeEnabled());
	});

	it('erro do servidor vai para o tratamento comum', async () => {
		const error = new Error('fora do ar');
		mocks.app.serverUrl = 'https://sync.test';
		mocks.api.authConfig.mockRejectedValue(error);
		render(LoginPage);
		await userEvent.click(loginButton());
		await vi.waitFor(() => expect(mocks.app.handleError).toHaveBeenCalledWith(error));
		await vi.waitFor(() => expect(loginButton()).toBeEnabled());
	});

	it('testa o servidor e diz se respondeu', async () => {
		mocks.app.serverUrl = 'https://sync.test';
		render(LoginPage);
		const test = screen.getByRole('button', { name: m['sync.login.test']() });

		mocks.api.health.mockResolvedValueOnce({ version: '1.7.0' });
		await userEvent.click(test);
		await vi.waitFor(() =>
			expect(mocks.toast.success).toHaveBeenCalledWith(
				m['sync.login.server.ok']({ version: '1.7.0' })
			)
		);

		mocks.api.health.mockRejectedValueOnce(new Error('x'));
		await userEvent.click(test);
		await vi.waitFor(() =>
			expect(mocks.toast.error).toHaveBeenCalledWith(m['sync.errors.serverOffline']())
		);
	});

	it('guarda o endereço uma vez, depois que a digitação para', async () => {
		// Fake clock: on a busy machine the real 400 ms pause could end between two keys.
		vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
		try {
			render(LoginPage);
			await userEvent.setup({ delay: null }).type(urlField(), 'https://a.b/');
			vi.advanceTimersByTime(399);
			expect(mocks.setItem).not.toHaveBeenCalled();
			vi.advanceTimersByTime(1);
			expect(mocks.setItem).toHaveBeenCalledTimes(1);
			expect(mocks.setItem).toHaveBeenCalledWith(STORAGE_KEYS.serverUrl, 'https://a.b');
		} finally {
			vi.useRealTimers();
		}
	});

	it('copia o endereço de retorno', async () => {
		const clipboard = userEvent.setup();
		const write = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue();
		render(LoginPage);
		await clipboard.click(screen.getByRole('button', { name: /chromiumapp/ }));
		expect(write).toHaveBeenCalledWith('https://abc.chromiumapp.org/');
		expect(mocks.toast.success).toHaveBeenCalledWith(m['sync.common.copied']());
	});
});
