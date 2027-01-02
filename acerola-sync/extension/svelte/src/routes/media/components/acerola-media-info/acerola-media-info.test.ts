import { render } from '@testing-library/svelte';
import { describe, expect, it } from 'vitest';
import { m } from '$lib/paraglide/messages';
import { makeMedia } from '../../../../../tests/fixtures/media';
import AcerolaMediaInfo from './acerola-media-info.svelte';

const labels = () => [...document.querySelectorAll('dt')].map((item) => item.textContent);
const value = (label: string) =>
	[...document.querySelectorAll('dt')].find((item) => item.textContent === label)
		?.nextElementSibling?.textContent;

describe('AcerolaMediaInfo', () => {
	it('só mostra as linhas que têm valor', () => {
		const media = makeMedia({ format: null, status: null, duration: null, episodes: 12 });
		render(AcerolaMediaInfo, { props: { data: { media } } });
		expect(labels()).toEqual([m['sync.media.episodes.label']()]);
	});

	it('sem nada para mostrar, a ficha some', () => {
		const media = makeMedia({ format: null, status: null, duration: null, episodes: null });
		render(AcerolaMediaInfo, { props: { data: { media } } });
		expect(document.querySelector('[data-media-info]')).toBeNull();
	});

	it('a data é a do calendário, sem voltar um dia pelo fuso', () => {
		const media = makeMedia({ startDate: '2023-09-29' });
		render(AcerolaMediaInfo, { props: { data: { media } } });
		expect(value(m['sync.media.info.start']())).toContain('29');
	});

	it('limita os sinônimos a três', () => {
		const media = makeMedia({ synonyms: ['a', 'b', 'c', 'd'] });
		render(AcerolaMediaInfo, { props: { data: { media } } });
		expect(value(m['sync.media.info.synonyms']())).toBe('a · b · c');
	});
});
