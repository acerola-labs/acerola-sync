import { fireEvent, render, screen, within } from '@testing-library/svelte';
import { userEvent } from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { toast } from 'svelte-sonner';
import { storage } from 'wxt/utils/storage';
import type { CustomSite } from '$lib/api/types';
import { sendMessage } from '$lib/messaging';
import { m } from '$lib/paraglide/messages';
import { app } from '$lib/state/app.svelte';
import { BUILT_IN_SITES } from '$lib/tracking/registry';

const request = vi.fn(async (..._args: unknown[]) => true);
const contains = vi.fn(async (..._args: unknown[]) => true);

vi.mock('wxt/browser', () => ({
	browser: {
		permissions: {
			request: (...args: unknown[]) => request(...(args as [])),
			contains: (...args: unknown[]) => contains(...(args as []))
		},
		runtime: { getURL: (path: string) => `chrome-extension://acerola${path}` }
	}
}));
const setItem = vi.fn(async (..._args: unknown[]) => undefined);
vi.mock('wxt/utils/storage', () => ({
	storage: {
		getItem: vi.fn(async () => null),
		setItem: (...args: unknown[]) => setItem(...(args as [])),
		removeItem: vi.fn(async () => undefined)
	}
}));
const testSiteOnTab = vi.fn();
vi.mock('$lib/services/site-test.service', () => ({
	testSiteOnTab: (...args: unknown[]) => testSiteOnTab(...args)
}));
vi.mock('$lib/messaging', () => ({ sendMessage: vi.fn(async () => undefined) }));
vi.mock('$lib/hooks/theme/use-theme.svelte', () => ({
	useTheme: () => ({ mode: 'dark', setMode: vi.fn() })
}));

const site: CustomSite = {
	id: '1',
	name: 'AnimeFire',
	mediaType: 'ANIME',
	matchPattern: 'https://animefire.one/*',
	urlPattern: '/(?<id>[\\w-]{11})/(?<progress>\\d+)',
	titleSelector: 'h1',
	enabled: true,
	searchUrl: 'https://animefire.one/pesquisar?q={title}'
};

const api = {
	customSites: vi.fn(),
	createCustomSite: vi.fn(),
	updateCustomSite: vi.fn(),
	deleteCustomSite: vi.fn()
};

const appMock = vi.hoisted(() => ({
	mode: 'popup' as 'popup' | 'page',
	openFullPage: (() => undefined) as (search?: string) => unknown
}));
vi.mock('$lib/state/app.svelte', () => ({
	app: {
		get api() {
			return api;
		},
		get mode() {
			return appMock.mode;
		},
		session: { user: { name: 'vinicius' } },
		handleError: vi.fn(),
		logout: vi.fn(),
		openFullPage: (search?: string) => appMock.openFullPage(search)
	}
}));

import SettingsPage from '../page.svelte';

describe('SettingsPage', () => {
	beforeEach(() => {
		vi.clearAllMocks();
		appMock.mode = 'popup';
		appMock.openFullPage = vi.fn();
		api.customSites.mockResolvedValue([site]);
		api.updateCustomSite.mockResolvedValue(site);
	});

	it('editar abre o formulário preenchido e salva no mesmo site', async () => {
		const user = userEvent.setup();
		render(SettingsPage);

		await user.click(
			await screen.findByRole('button', { name: /Editar AnimeFire|Edit AnimeFire/ })
		);
		expect(
			await screen.findByRole('heading', { name: /Editar site|Edit site/ })
		).toBeInTheDocument();

		const search = screen.getByRole('textbox', { name: /Busca do site|Site search/ });
		expect(search).toHaveValue('https://animefire.one/pesquisar?q={title}');
		await user.clear(search);
		await user.type(search, 'https://animefire.one/animes/pesquisar?q={{title}');

		await user.click(screen.getByRole('button', { name: /Salvar site|Save site/ }));
		expect(api.updateCustomSite).toHaveBeenCalledWith(
			'1',
			expect.objectContaining({
				name: 'AnimeFire',
				titleSelector: 'h1',
				searchUrl: 'https://animefire.one/animes/pesquisar?q={title}'
			})
		);
		expect(api.createCustomSite).not.toHaveBeenCalled();
		// On: confirms the permission (already granted = the browser answers without asking).
		expect(request).toHaveBeenCalledWith({ origins: ['https://animefire.one/*'] });
	});

	it('trocar o domínio na edição pede a permissão do domínio novo', async () => {
		const user = userEvent.setup();
		render(SettingsPage);
		await user.click(
			await screen.findByRole('button', { name: /Editar AnimeFire|Edit AnimeFire/ })
		);

		const match = await screen.findByDisplayValue('https://animefire.one/*');
		await user.clear(match);
		await user.type(match, 'https://animefire.plus/*');
		await user.click(screen.getByRole('button', { name: /Salvar site|Save site/ }));

		expect(request).toHaveBeenCalledOnce();
		expect(api.updateCustomSite).toHaveBeenCalledWith(
			'1',
			expect.objectContaining({ matchPattern: 'https://animefire.plus/*' })
		);
	});

	it('site ligado sem permissão mostra "Liberar", que pede a permissão', async () => {
		contains.mockResolvedValueOnce(false);
		const user = userEvent.setup();
		render(SettingsPage);

		const grant = await screen.findByRole('button', { name: /Liberar|Allow/ });
		await user.click(grant);
		expect(request).toHaveBeenCalledWith({ origins: ['https://animefire.one/*'] });
	});

	it('no popup, "Modo avançado" leva o rascunho para a página cheia', async () => {
		const user = userEvent.setup();
		render(SettingsPage);
		await user.click(
			await screen.findByRole('button', { name: /Editar AnimeFire|Edit AnimeFire/ })
		);
		await user.click(screen.getByRole('button', { name: /Modo avançado|Advanced mode/ }));

		expect(setItem).toHaveBeenCalledWith(
			'local:pendingSiteDraft',
			expect.objectContaining({
				editingId: '1',
				draft: expect.objectContaining({ name: 'AnimeFire' })
			})
		);
		expect(appMock.openFullPage).toHaveBeenCalledWith('?site=1');
	});

	it('no popup, editar site com o número na página abre direto a página cheia', async () => {
		api.customSites.mockResolvedValue([{ ...site, progressSource: 'title' }]);
		const user = userEvent.setup();
		render(SettingsPage);
		await user.click(
			await screen.findByRole('button', { name: /Editar AnimeFire|Edit AnimeFire/ })
		);
		expect(appMock.openFullPage).toHaveBeenCalledWith('?site=1');
		expect(screen.queryByRole('heading', { name: /Editar site|Edit site/ })).toBeNull();
	});

	it('na página cheia, o modo avançado lê o número do título e testa numa aba', async () => {
		appMock.mode = 'page';
		testSiteOnTab.mockResolvedValue({
			status: 'ok',
			url: 'https://animefire.one/x/12',
			id: 'x',
			progress: 12,
			suggestion: null
		});
		const user = userEvent.setup();
		render(SettingsPage);
		await user.click(
			await screen.findByRole('button', { name: /Editar AnimeFire|Edit AnimeFire/ })
		);
		await user.click(screen.getByRole('button', { name: /Modo avançado|Advanced mode/ }));
		await user.click(screen.getByRole('tab', { name: /Título da página|Page title/ }));
		await user.type(
			screen.getByRole('textbox', { name: /Regex do número|Number regex/ }),
			'Ep (\\d+)'
		);
		await user.click(
			screen.getByRole('button', { name: /Testar numa aba|Test on an open tab/ })
		);
		expect(
			await screen.findByText(/Obra: x · número: 12|Media: x · number: 12/)
		).toBeInTheDocument();
		expect(testSiteOnTab).toHaveBeenCalledWith(
			expect.objectContaining({ progressSource: 'title', progressPattern: 'Ep (\\d+)' })
		);

		await user.click(screen.getByRole('button', { name: /Salvar site|Save site/ }));
		expect(api.updateCustomSite).toHaveBeenCalledWith(
			'1',
			expect.objectContaining({ progressSource: 'title', progressPattern: 'Ep (\\d+)' })
		);
	});

	const fill = (field: HTMLElement, value: string) =>
		fireEvent.input(field, { target: { value } });
	const addButton = () => screen.findByRole('button', { name: m['sync.settings.custom.add']() });
	const saveButton = () => screen.getByRole('button', { name: m['sync.settings.custom.save']() });

	async function fillNewSite() {
		await userEvent.click(await addButton());
		await screen.findByRole('heading', { name: m['sync.settings.custom.dialog.title']() });
		await fill(screen.getByPlaceholderText(m['sync.settings.custom.name']()), 'Leitor');
		await fill(
			screen.getByPlaceholderText('https://leitor.exemplo.com/*'),
			'https://leitor.test/*'
		);
		expect(saveButton()).toBeDisabled();
		await fill(
			screen.getByPlaceholderText(/^\/obra\//),
			'/obra/(?<id>[^/]+)/cap-(?<progress>\\d+)'
		);
	}

	it('site novo: pede a permissão, cria, avisa o background e fecha', async () => {
		render(SettingsPage);
		await fillNewSite();
		await userEvent.click(saveButton());
		expect(request).toHaveBeenCalledWith({ origins: ['https://leitor.test/*'] });
		await vi.waitFor(() =>
			expect(api.createCustomSite).toHaveBeenCalledWith(
				expect.objectContaining({
					name: 'Leitor',
					mediaType: 'MANGA',
					enabled: true,
					titleSelector: null,
					searchUrl: null,
					progressSelector: null,
					progressPattern: null
				})
			)
		);
		await vi.waitFor(() =>
			expect(sendMessage).toHaveBeenCalledWith({ type: 'custom-sites:refresh' })
		);
		await vi.waitFor(() =>
			expect(
				screen.queryByRole('heading', { name: m['sync.settings.custom.dialog.title']() })
			).toBeNull()
		);
	});

	it('sem a permissão do domínio o site não é salvo', async () => {
		request.mockResolvedValueOnce(false);
		const error = vi.spyOn(toast, 'error');
		render(SettingsPage);
		await fillNewSite();
		await userEvent.click(saveButton());
		await vi.waitFor(() =>
			expect(error).toHaveBeenCalledWith(m['sync.settings.custom.permissionDenied']())
		);
		expect(api.createCustomSite).not.toHaveBeenCalled();
	});

	it('o endereço de exemplo mostra o que a regra lê', async () => {
		render(SettingsPage);
		await fillNewSite();
		const sample = screen.getByPlaceholderText(m['sync.settings.custom.sampleUrl']());
		await fill(sample, 'https://leitor.test/obra/csm/cap-12');
		expect(
			screen.getByText(m['sync.settings.custom.preview.label']({ id: 'csm', progress: '12' }))
		).toBeInTheDocument();
		await fill(sample, 'https://leitor.test/outra');
		expect(screen.getByText(m['sync.settings.custom.preview.none']())).toBeInTheDocument();
	});

	it('desligar um site não pede permissão; ligar sem ela não muda nada', async () => {
		const first = render(SettingsPage);
		const row = () => screen.getByText('AnimeFire').closest('li')!;
		await screen.findByText('AnimeFire');
		await userEvent.click(within(row()).getByRole('switch'));
		expect(request).not.toHaveBeenCalled();
		expect(api.updateCustomSite).toHaveBeenCalledWith(
			'1',
			expect.objectContaining({ enabled: false })
		);
		first.unmount();

		api.updateCustomSite.mockClear();
		api.customSites.mockResolvedValue([{ ...site, enabled: false }]);
		request.mockResolvedValueOnce(false);
		render(SettingsPage);
		await screen.findByText('AnimeFire');
		await userEvent.click(within(row()).getByRole('switch'));
		expect(request).toHaveBeenCalledOnce();
		expect(api.updateCustomSite).not.toHaveBeenCalled();
	});

	it('excluir tira o site e avisa o background', async () => {
		render(SettingsPage);
		await screen.findByText('AnimeFire');
		await userEvent.click(screen.getByRole('button', { name: m['sync.common.remove']() }));
		expect(api.deleteCustomSite).toHaveBeenCalledWith('1');
		await vi.waitFor(() =>
			expect(sendMessage).toHaveBeenCalledWith({ type: 'custom-sites:refresh' })
		);
	});

	it('desliga e religa um site embutido', async () => {
		render(SettingsPage);
		await screen.findByText('AnimeFire');
		const [builtIn] = BUILT_IN_SITES;
		const toggle = within(screen.getByText(builtIn.name).closest('li')!).getByRole('switch');
		await userEvent.click(toggle);
		expect(setItem).toHaveBeenLastCalledWith('local:disabledSites', [builtIn.id]);
		await userEvent.click(toggle);
		expect(setItem).toHaveBeenLastCalledWith('local:disabledSites', []);
	});

	it('a espera do mangá fica entre 0 e 120 segundos', async () => {
		render(SettingsPage);
		await screen.findByText('AnimeFire');
		const less = screen.getByRole('button', { name: '-5' });
		for (let i = 0; i < 3; i++) await userEvent.click(less);
		expect(screen.getByText('0s')).toBeInTheDocument();
		const more = screen.getByRole('button', { name: '+5' });
		for (let i = 0; i < 25; i++) await fireEvent.click(more);
		expect(screen.getByText('120s')).toBeInTheDocument();
		expect(setItem).toHaveBeenLastCalledWith('local:mangaDelaySeconds', 120);
	});

	it('a página cheia retoma o rascunho do popup já no modo avançado', async () => {
		appMock.mode = 'page';
		history.replaceState({}, '', '/?site=1');
		vi.mocked(storage.getItem).mockImplementation(async (key: string) =>
			key === 'local:pendingSiteDraft'
				? { editingId: '1', draft: { ...site, name: 'Rascunho' } }
				: null
		);
		render(SettingsPage);
		expect(await screen.findByDisplayValue('Rascunho')).toBeInTheDocument();
		expect(document.querySelector('[data-advanced]')).not.toBeNull();
		expect(storage.removeItem).toHaveBeenCalledWith('local:pendingSiteDraft');
		await userEvent.click(saveButton());
		await vi.waitFor(() =>
			expect(api.updateCustomSite).toHaveBeenCalledWith(
				'1',
				expect.objectContaining({ name: 'Rascunho' })
			)
		);
		vi.mocked(storage.getItem).mockImplementation(async () => null);
		history.replaceState({}, '', '/');
	});

	it('o teste numa aba explica cada resultado e aplica a sugestão', async () => {
		appMock.mode = 'page';
		render(SettingsPage);
		await userEvent.click(
			await screen.findByRole('button', { name: /Editar AnimeFire|Edit AnimeFire/ })
		);
		await userEvent.click(document.querySelector('[data-advanced-toggle]')!);
		const test = document.querySelector('[data-test-tab]')!;

		testSiteOnTab.mockResolvedValueOnce({ status: 'no-tab' });
		await userEvent.click(test);
		expect(await screen.findByText(m['sync.settings.custom.test.noTab']())).toBeInTheDocument();

		testSiteOnTab.mockResolvedValueOnce({ status: 'error', message: 'quebrou' });
		await userEvent.click(test);
		expect(
			await screen.findByText(m['sync.settings.custom.test.failed']({ message: 'quebrou' }))
		).toBeInTheDocument();

		const suggestion = {
			source: 'selector',
			selector: '.num',
			pattern: 'Cap (\\d+)',
			text: 'Cap 30',
			progress: 30
		};
		const found = { status: 'ok', url: 'https://animefire.one/x', id: 'x' };
		testSiteOnTab.mockResolvedValueOnce({ ...found, progress: null, suggestion });
		await userEvent.click(test);
		expect(
			await screen.findByText(m['sync.settings.custom.test.noProgress']())
		).toBeInTheDocument();

		testSiteOnTab.mockResolvedValueOnce({ ...found, progress: 30, suggestion: null });
		await userEvent.click(
			screen.getByRole('button', { name: m['sync.settings.custom.suggestion.use']() })
		);
		expect(testSiteOnTab).toHaveBeenLastCalledWith(
			expect.objectContaining({
				progressSource: 'selector',
				progressSelector: '.num',
				progressPattern: 'Cap (\\d+)'
			})
		);
		expect(await screen.findByDisplayValue('.num')).toBeInTheDocument();
	});

	it('a permissão é pedida dentro do clique, antes de qualquer espera', async () => {
		appMock.mode = 'page';
		render(SettingsPage);
		await userEvent.click(
			await screen.findByRole('button', { name: /Editar AnimeFire|Edit AnimeFire/ })
		);
		await userEvent.click(document.querySelector('[data-advanced-toggle]')!);
		request.mockClear();
		testSiteOnTab.mockResolvedValue({ status: 'no-tab' });
		// The browser only accepts the request in the same task as the click.
		(document.querySelector('[data-test-tab]') as HTMLElement).click();
		expect(request).toHaveBeenCalledOnce();
		request.mockClear();
		saveButton().click();
		expect(request).toHaveBeenCalledOnce();
		await vi.waitFor(() => expect(api.updateCustomSite).toHaveBeenCalled());
	});

	it('sai da conta pelo cartão do perfil', async () => {
		render(SettingsPage);
		await screen.findByText('AnimeFire');
		expect(screen.getByText('vinicius')).toBeInTheDocument();
		await userEvent.click(screen.getByRole('button', { name: m['sync.settings.logout']() }));
		expect(app.logout).toHaveBeenCalledOnce();
	});
});
