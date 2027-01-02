import { render, screen } from '@testing-library/svelte';
import { describe, expect, it } from 'vitest';
import { formatLabel } from '$lib/utils/labels.util';
import { makeMedia } from '../../../../../tests/fixtures/media';
import AcerolaMediaHero from './acerola-media-hero.svelte';

describe('AcerolaMediaHero', () => {
	it('mostra título, título em inglês e gêneros', () => {
		const media = makeMedia({
			titleEnglish: 'Frieren: Beyond Journey’s End',
			genres: ['Adventure', 'Drama']
		});
		render(AcerolaMediaHero, { props: { data: { media } } });
		expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Sousou no Frieren');
		expect(screen.getByText('Frieren: Beyond Journey’s End')).toBeInTheDocument();
		expect(screen.getByText('Adventure · Drama')).toBeInTheDocument();
	});

	it('título em inglês igual ao principal não se repete', () => {
		const media = makeMedia({ titleEnglish: 'Sousou no Frieren' });
		render(AcerolaMediaHero, { props: { data: { media } } });
		expect(screen.getAllByText('Sousou no Frieren')).toHaveLength(1);
	});

	it('mangá no formato mangá mostra uma ficha só', () => {
		const media = makeMedia({ mediaType: 'MANGA', format: 'MANGA' });
		render(AcerolaMediaHero, { props: { data: { media } } });
		expect(screen.getAllByText(formatLabel('MANGA'))).toHaveLength(1);
	});

	it('sem banner usa a capa borrada; sem capa não há imagem', async () => {
		const coverUrl = 'https://img.test/cover.jpg';
		const { container, rerender } = render(AcerolaMediaHero, {
			props: { data: { media: makeMedia({ coverUrl }) } }
		});
		const images = container.querySelectorAll('img');
		expect(images).toHaveLength(2);
		expect(images[0]).toHaveClass('blur-2xl');
		await rerender({ data: { media: makeMedia() } });
		expect(container.querySelector('img')).toBeNull();
	});
});
