import { render, screen } from '@testing-library/svelte';
import { describe, expect, it } from 'vitest';
import { m } from '$lib/paraglide/messages';
import { makeEntry, makeMedia } from '../../../../../tests/fixtures/media';
import AcerolaMediaStats from './acerola-media-stats.svelte';

describe('AcerolaMediaStats', () => {
	it('mostra a sua nota quando não há próximo episódio', () => {
		render(AcerolaMediaStats, {
			props: { data: { media: makeMedia(), entry: makeEntry({ score: 85 }) } }
		});
		expect(screen.getByText(m['sync.media.yourScore']())).toBeInTheDocument();
		expect(screen.getByText('85')).toBeInTheDocument();
	});

	it('com episódio marcado, mostra quando sai no lugar da nota', () => {
		const media = makeMedia({
			nextAiringEpisode: 8,
			nextAiringAt: new Date(Date.now() + 3 * 3_600_000).toISOString()
		});
		render(AcerolaMediaStats, { props: { data: { media, entry: null } } });
		expect(screen.getByText(m['sync.media.next.label']({ episode: 8 }))).toBeInTheDocument();
		expect(screen.queryByText(m['sync.media.yourScore']())).toBeNull();
	});

	it('mangá sem nota nem total conhecido', () => {
		const media = makeMedia({ mediaType: 'MANGA', averageScore: null, episodes: null });
		render(AcerolaMediaStats, { props: { data: { media, entry: null } } });
		expect(screen.getByText(m['sync.media.chapters.label']())).toBeInTheDocument();
		expect(screen.getByText('?')).toBeInTheDocument();
		expect(screen.getAllByText('—')).toHaveLength(2);
	});
});
