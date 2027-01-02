import { render, screen } from '@testing-library/svelte';
import { userEvent } from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { m } from '$lib/paraglide/messages';
import { makeMedia } from '../../../../tests/fixtures/media';

const mocks = vi.hoisted(() => ({
	app: {
		mode: 'popup',
		api: { search: vi.fn() },
		push: vi.fn(),
		handleError: vi.fn()
	}
}));
vi.mock('$lib/state/app.svelte', () => ({ app: mocks.app }));

import SearchPage from '../page.svelte';

const hit = { media: makeMedia({ id: 4 }), entry: null, source: 'LOCAL' as const };
const field = () => screen.getByRole('searchbox');
const search = mocks.app.api.search;

describe('SearchPage', () => {
	beforeEach(() => {
		search.mockResolvedValue([hit]);
	});

	it('digitando, busca uma vez só no espelho depois da pausa', async () => {
		render(SearchPage);
		await userEvent.type(field(), 'frieren');
		expect(await screen.findByText('Sousou no Frieren')).toBeInTheDocument();
		expect(search.mock.calls).toEqual([['frieren', undefined, false]]);
	});

	it('o botão busca no AniList', async () => {
		render(SearchPage, { props: { initialQuery: 'frieren' } });
		await screen.findByText('Sousou no Frieren');
		await userEvent.click(screen.getByRole('button', { name: m['sync.search.remote']() }));
		expect(search).toHaveBeenLastCalledWith('frieren', undefined, true);
	});

	it('trocar o tipo refaz a busca com ele', async () => {
		render(SearchPage, { props: { initialQuery: 'frieren' } });
		await screen.findByText('Sousou no Frieren');
		await userEvent.click(screen.getByRole('tab', { name: m['sync.media.type.manga']() }));
		expect(search).toHaveBeenLastCalledWith('frieren', 'MANGA', false);
	});

	it('com o tipo fixo, busca nele e não mostra as abas', async () => {
		render(SearchPage, { props: { mediaType: 'MANGA', initialQuery: 'frieren' } });
		await screen.findByText('Sousou no Frieren');
		expect(search).toHaveBeenCalledWith('frieren', 'MANGA', false);
		expect(screen.queryByRole('tab')).toBeNull();
	});

	it('abre a obra, ou entrega a escolha quando há onPick', async () => {
		const first = render(SearchPage, { props: { initialQuery: 'frieren' } });
		await userEvent.click(await screen.findByRole('button', { name: 'Sousou no Frieren' }));
		expect(mocks.app.push).toHaveBeenCalledWith({ name: 'media', mediaId: 4 });
		first.unmount();
		mocks.app.push.mockClear();

		const onPick = vi.fn();
		render(SearchPage, { props: { initialQuery: 'frieren', onPick } });
		await userEvent.click(await screen.findByRole('button', { name: 'Sousou no Frieren' }));
		expect(onPick).toHaveBeenCalledWith(hit);
		expect(mocks.app.push).not.toHaveBeenCalled();
	});

	it('sem resultado mostra o estado vazio; campo limpo não busca', async () => {
		search.mockResolvedValue([]);
		render(SearchPage, { props: { initialQuery: 'nada' } });
		expect(await screen.findByText(m['sync.search.empty.label']())).toBeInTheDocument();
		await userEvent.clear(field());
		await vi.waitFor(() =>
			expect(screen.queryByText(m['sync.search.empty.label']())).toBeNull()
		);
		expect(search).toHaveBeenCalledTimes(1);
	});

	it('erro vai para o tratamento comum e libera o botão', async () => {
		const error = new Error('x');
		search.mockRejectedValue(error);
		render(SearchPage, { props: { initialQuery: 'frieren' } });
		await vi.waitFor(() => expect(mocks.app.handleError).toHaveBeenCalledWith(error));
		await vi.waitFor(() =>
			expect(screen.getByRole('button', { name: m['sync.search.remote']() })).toBeEnabled()
		);
	});
});
