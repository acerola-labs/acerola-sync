import { render, screen } from '@testing-library/svelte';
import { userEvent } from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { LinkRequest } from '$lib/messaging';
import { m } from '$lib/paraglide/messages';
import { makeMedia } from '../../../../tests/fixtures/media';

const mocks = vi.hoisted(() => ({
	app: {
		mode: 'page',
		api: { search: vi.fn(), saveMapping: vi.fn() },
		push: vi.fn(),
		handleError: vi.fn()
	}
}));
vi.mock('$lib/state/app.svelte', () => ({ app: mocks.app }));
vi.mock('svelte-sonner', () => ({ toast: { success: vi.fn() } }));

import LinkPage from '../page.svelte';

const request: LinkRequest = {
	site: 'sakura',
	identifier: 'csm',
	title: 'Chainsaw Man',
	mediaType: 'MANGA'
};
const media = makeMedia({
	id: 8,
	mediaType: 'MANGA',
	titleUserPreferred: 'Chainsaw Man (AniList)'
});

describe('LinkPage', () => {
	beforeEach(() => {
		mocks.app.api.search.mockResolvedValue([{ media, entry: null, source: 'LOCAL' }]);
		mocks.app.api.saveMapping.mockResolvedValue({});
	});

	it('já busca pelo título e pelo tipo do site', async () => {
		render(LinkPage, { props: { request } });
		await screen.findByText('Chainsaw Man (AniList)');
		expect(mocks.app.api.search).toHaveBeenCalledWith('Chainsaw Man', 'MANGA', false);
	});

	it('escolher a obra grava o vínculo e mostra o sucesso', async () => {
		render(LinkPage, { props: { request } });
		await userEvent.click(
			await screen.findByRole('button', { name: 'Chainsaw Man (AniList)' })
		);
		expect(mocks.app.api.saveMapping).toHaveBeenCalledWith({
			site: 'sakura',
			identifier: 'csm',
			mediaId: 8,
			title: 'Chainsaw Man'
		});
		expect(
			await screen.findByRole('button', { name: m['sync.link.close']() })
		).toBeInTheDocument();
		expect(screen.queryByRole('searchbox')).toBeNull();
		expect(mocks.app.push).not.toHaveBeenCalled();
	});

	it('se não gravar, continua na busca', async () => {
		const error = new Error('x');
		mocks.app.api.saveMapping.mockRejectedValue(error);
		render(LinkPage, { props: { request } });
		await userEvent.click(
			await screen.findByRole('button', { name: 'Chainsaw Man (AniList)' })
		);
		await vi.waitFor(() => expect(mocks.app.handleError).toHaveBeenCalledWith(error));
		expect(screen.getByRole('searchbox')).toBeInTheDocument();
	});
});
