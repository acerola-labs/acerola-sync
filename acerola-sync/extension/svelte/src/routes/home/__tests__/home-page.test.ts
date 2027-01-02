import { render, screen, within } from '@testing-library/svelte';
import { userEvent } from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { m } from '$lib/paraglide/messages';
import { app } from '$lib/state/app.svelte';
import { statusLabel } from '$lib/utils/labels.util';
import { makeEntry, makeEntryWithMedia, makeMedia } from '../../../../tests/fixtures/media';

const api = {
	entries: vi.fn(),
	entryCounts: vi.fn(),
	entryFacets: vi.fn(),
	updateEntry: vi.fn()
};
const push = vi.fn();

vi.mock('$lib/state/app.svelte', () => ({
	app: {
		get api() {
			return api;
		},
		mode: 'popup',
		here: null,
		session: { user: { name: 'vinicius' } },
		push: (...args: unknown[]) => push(...args),
		handleError: vi.fn()
	}
}));

import HomePage from '../page.svelte';

const herePage = {
	site: 'sakuramangas',
	identifier: 'ruri',
	title: 'RuriDragon',
	progress: null,
	mediaType: 'MANGA',
	url: ''
};

describe('HomePage', () => {
	beforeEach(() => {
		vi.clearAllMocks();
		Object.assign(app, { mode: 'popup', here: null });
		api.entryCounts.mockResolvedValue([
			{ mediaType: 'ANIME', status: 'CURRENT', count: 2 },
			{ mediaType: 'ANIME', status: 'COMPLETED', count: 40 },
			{ mediaType: 'MANGA', status: 'CURRENT', count: 5 }
		]);
		api.entryFacets.mockResolvedValue({ genres: ['Drama'], formats: ['TV'], years: [2024] });
		api.entries.mockResolvedValue([
			makeEntryWithMedia({ progress: 3 }, { id: 1, titleUserPreferred: 'Frieren' }),
			makeEntryWithMedia({ progress: 1 }, { id: 2, titleUserPreferred: 'Dandadan' })
		]);
	});

	it('abre em "assistindo" com o primeiro em destaque', async () => {
		render(HomePage);

		expect(await screen.findByText('Dandadan')).toBeInTheDocument();
		expect(api.entries).toHaveBeenCalledWith({
			mediaType: 'ANIME',
			status: 'CURRENT',
			filters: expect.objectContaining({ q: '', sort: 'updated', genres: [] }),
			limit: 48,
			offset: 0
		});
		expect(api.entryFacets).toHaveBeenCalledWith('ANIME');
		expect(document.querySelector('[data-spotlight]')).toHaveTextContent('Frieren');
		expect(screen.getByRole('tab', { name: /Completed|Completo/ })).toHaveTextContent('40');
	});

	it('troca de status e de tipo buscando do espelho', async () => {
		const user = userEvent.setup();
		render(HomePage);
		await screen.findByText('Dandadan');

		await user.click(screen.getByRole('tab', { name: /Completed|Completo/ }));
		expect(api.entries).toHaveBeenLastCalledWith(
			expect.objectContaining({ mediaType: 'ANIME', status: 'COMPLETED', offset: 0 })
		);

		await user.click(screen.getByRole('tab', { name: /^Manga|^Mangá/ }));
		expect(api.entries).toHaveBeenLastCalledWith(
			expect.objectContaining({ mediaType: 'MANGA', status: 'COMPLETED', offset: 0 })
		);
	});

	it('"revendo" aparece mesmo sem nada nele, e abre a lista', async () => {
		const user = userEvent.setup();
		render(HomePage);
		await screen.findByText('Dandadan');

		const rewatching = screen.getByRole('tab', { name: /Rewatching|Revendo/ });
		expect(rewatching).toHaveTextContent('0');
		await user.click(rewatching);
		expect(api.entries).toHaveBeenLastCalledWith(
			expect.objectContaining({ mediaType: 'ANIME', status: 'REPEATING', offset: 0 })
		);

		await user.click(screen.getByRole('tab', { name: /^Manga|^Mangá/ }));
		expect(screen.getByRole('tab', { name: /Rereading|Relendo/ })).toBeInTheDocument();
	});

	it('filtro vai para o server na lista e na contagem, e tira o destaque', async () => {
		const user = userEvent.setup();
		render(HomePage);
		await screen.findByText('Dandadan');

		await user.click(screen.getByRole('button', { name: /Filtros|Filters/ }));
		await user.click(await screen.findByRole('button', { name: 'Drama' }));

		const drama = expect.objectContaining({ genres: ['Drama'] });
		expect(api.entries).toHaveBeenLastCalledWith(
			expect.objectContaining({ filters: drama, offset: 0 })
		);
		expect(api.entryCounts).toHaveBeenLastCalledWith({ mediaType: 'ANIME', filters: drama });
		await vi.waitFor(() => expect(document.querySelector('[data-spotlight]')).toBeNull());

		// Genre belongs to the type: switching to manga clears it.
		await user.click(screen.getByRole('tab', { name: /^Manga|^Mangá/ }));
		expect(api.entries).toHaveBeenLastCalledWith(
			expect.objectContaining({
				mediaType: 'MANGA',
				filters: expect.objectContaining({ genres: [] })
			})
		);
	});

	it('+1 que conclui tira o card da aba', async () => {
		const user = userEvent.setup();
		api.updateEntry.mockResolvedValue({
			...makeEntryWithMedia(
				{ progress: 2, status: 'COMPLETED' },
				{ id: 2, titleUserPreferred: 'Dandadan' }
			),
			pending: false
		});
		render(HomePage);
		const card = (await screen.findByText('Dandadan')).closest(
			'[data-media-card]'
		) as HTMLElement;

		const buttons = card.querySelectorAll('button');
		await user.click(buttons[buttons.length - 1]);

		expect(api.updateEntry).toHaveBeenCalledWith(2, { progress: 2 });
		await vi.waitFor(() => expect(screen.queryByText('Dandadan')).not.toBeInTheDocument());
	});

	it('página cheia de resultados mostra o fim da grade para carregar mais', async () => {
		api.entries.mockResolvedValue(
			Array.from({ length: 48 }, (_, index) =>
				makeEntryWithMedia({}, { id: index + 1, titleUserPreferred: `Obra ${index + 1}` })
			)
		);
		render(HomePage);
		await screen.findByText('Obra 48');
		expect(document.querySelector('[data-sentinel]')).toBeInTheDocument();
	});

	it('mostra a obra da aba aberta no lugar do destaque', async () => {
		const { app } = await import('$lib/state/app.svelte');
		(app as { here: unknown }).here = {
			page: {
				site: 'sakuramangas',
				identifier: 'ruri',
				title: 'RuriDragon',
				progress: null,
				mediaType: 'MANGA',
				url: ''
			},
			resolved: null
		};
		render(HomePage);
		expect(await screen.findByText('RuriDragon')).toBeInTheDocument();
		expect(document.querySelector('[data-here]')).toBeInTheDocument();
		(app as { here: unknown }).here = null;
	});

	it('obra da aba na lista vira destaque, com +1 nela', async () => {
		const media = makeMedia({ id: 9, titleUserPreferred: 'Solo Leveling' });
		const entry = makeEntry({ mediaId: 9, progress: 5 });
		Object.assign(app, { here: { page: herePage, resolved: { media, entry } } });
		api.updateEntry.mockResolvedValue({ ...entry, progress: 6, media, pending: false });
		render(HomePage);
		await screen.findByText('Dandadan');

		const spotlight = document.querySelector('[data-spotlight]') as HTMLElement;
		expect(spotlight).toHaveTextContent('Solo Leveling');
		expect(document.querySelectorAll('[data-spotlight]')).toHaveLength(1);
		await userEvent.click(
			within(spotlight).getByRole('button', { name: m['sync.card.increment']() })
		);
		expect(api.updateEntry).toHaveBeenCalledWith(9, { progress: 6 });
	});

	it('obra da aba fora da lista abre a obra; sem par no AniList, abre o vincular', async () => {
		const media = makeMedia({ id: 9, titleUserPreferred: 'Solo Leveling' });
		Object.assign(app, { here: { page: herePage, resolved: { media, entry: null } } });
		const first = render(HomePage);
		await userEvent.click(
			await screen.findByRole('button', { name: m['sync.home.here.open']() })
		);
		expect(push).toHaveBeenCalledWith({ name: 'media', mediaId: 9 });
		first.unmount();

		Object.assign(app, { here: { page: herePage, resolved: null } });
		render(HomePage);
		await userEvent.click(
			await screen.findByRole('button', { name: m['sync.home.here.link']() })
		);
		expect(push).toHaveBeenLastCalledWith({
			name: 'link',
			request: {
				site: 'sakuramangas',
				identifier: 'ruri',
				title: 'RuriDragon',
				mediaType: 'MANGA'
			}
		});
	});

	it('na página cheia, soma assistindo com revendo e pausado com largado', async () => {
		Object.assign(app, { mode: 'page' });
		api.entryCounts.mockResolvedValue([
			{ mediaType: 'ANIME', status: 'CURRENT', count: 2 },
			{ mediaType: 'ANIME', status: 'REPEATING', count: 3 },
			{ mediaType: 'ANIME', status: 'PAUSED', count: 4 },
			{ mediaType: 'ANIME', status: 'DROPPED', count: 5 },
			{ mediaType: 'MANGA', status: 'CURRENT', count: 90 }
		]);
		render(HomePage);
		const tile = (label: string) =>
			screen.getAllByText(label).find((node) => !node.closest('[role="tab"]'))!.parentElement;
		await vi.waitFor(
			() => {
				expect(tile(statusLabel('CURRENT', 'ANIME'))).toHaveTextContent(/5$/);
				expect(tile(m['sync.home.onHold']())).toHaveTextContent(/9$/);
			},
			{ timeout: 3000 }
		);
	});

	it('resposta atrasada da aba anterior é descartada', async () => {
		render(HomePage);
		await screen.findByText('Dandadan');
		let answerLate!: (items: unknown[]) => void;
		api.entries.mockReturnValueOnce(new Promise((resolve) => (answerLate = resolve)));
		await userEvent.click(screen.getByRole('tab', { name: /Completed|Completo/ }));
		api.entries.mockResolvedValueOnce([
			makeEntryWithMedia({ status: 'PLANNING' }, { id: 7, titleUserPreferred: 'Nova' })
		]);
		await userEvent.click(
			screen.getByRole('tab', { name: new RegExp(statusLabel('PLANNING', 'ANIME')) })
		);
		await screen.findByText('Nova');
		answerLate([makeEntryWithMedia({}, { id: 8, titleUserPreferred: 'Atrasada' })]);
		await new Promise((resolve) => setTimeout(resolve, 20));
		expect(screen.queryByText('Atrasada')).toBeNull();
		expect(screen.getByText('Nova')).toBeInTheDocument();
	});

	it('chegando ao fim da grade carrega a próxima página, sem repetir obra', async () => {
		let reachEnd!: () => void;
		vi.stubGlobal(
			'IntersectionObserver',
			class {
				constructor(callback: (items: { isIntersecting: boolean }[]) => void) {
					reachEnd = () => callback([{ isIntersecting: true }]);
				}
				observe() {}
				disconnect() {}
			}
		);
		const work = (id: number) =>
			makeEntryWithMedia({}, { id, titleUserPreferred: `Obra ${id}` });
		api.entries.mockResolvedValueOnce(Array.from({ length: 48 }, (_, i) => work(i + 1)));
		render(HomePage);
		await screen.findByText('Obra 48');
		api.entries.mockResolvedValueOnce([work(48), work(49)]);
		reachEnd();
		await screen.findByText('Obra 49');
		expect(api.entries).toHaveBeenLastCalledWith(expect.objectContaining({ offset: 48 }));
		expect(screen.getAllByText('Obra 48')).toHaveLength(1);
		expect(document.querySelector('[data-sentinel]')).toBeNull();
		vi.unstubAllGlobals();
	});
});
