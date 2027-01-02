import { render, screen } from '@testing-library/svelte';
import { userEvent } from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { m } from '$lib/paraglide/messages';
import type { HerePage } from '$lib/state/app.svelte';
import { makeMedia } from '../../../../../tests/fixtures/media';
import AcerolaHomeHere from './acerola-home-here.svelte';

const page = {
	site: 'sakuramangas',
	identifier: 'ruri',
	title: 'RuriDragon',
	progress: null,
	mediaType: 'MANGA',
	url: ''
} as HerePage['page'];

function setup(resolved: HerePage['resolved']) {
	const events = { onOpen: vi.fn(), onLink: vi.fn() };
	render(AcerolaHomeHere, {
		props: { data: { here: { page, resolved }, site: 'Sakura Mangás' }, events }
	});
	return events;
}

describe('AcerolaHomeHere', () => {
	it('obra achada mostra o nome do AniList e abre', async () => {
		const media = makeMedia({ id: 9, titleUserPreferred: 'Ruri no Dragon' });
		const events = setup({ media, entry: null } as HerePage['resolved']);
		expect(screen.getByText('Ruri no Dragon')).toBeInTheDocument();
		expect(screen.getByText(m['sync.home.here.notListed']())).toBeInTheDocument();
		await userEvent.click(screen.getByRole('button', { name: m['sync.home.here.open']() }));
		expect(events.onOpen).toHaveBeenCalledWith(9);
	});

	it('sem par no AniList mostra o título do site e pede o vínculo', async () => {
		const events = setup(null);
		expect(screen.getByText('RuriDragon')).toBeInTheDocument();
		expect(
			screen.getByText(m['sync.home.here.label']({ site: 'Sakura Mangás' }))
		).toBeInTheDocument();
		await userEvent.click(screen.getByRole('button', { name: m['sync.home.here.link']() }));
		expect(events.onLink).toHaveBeenCalledWith({
			site: 'sakuramangas',
			identifier: 'ruri',
			title: 'RuriDragon',
			mediaType: 'MANGA'
		});
	});
});
