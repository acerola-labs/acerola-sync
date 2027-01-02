import { render, screen } from '@testing-library/svelte';
import { userEvent } from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { formatLabel, mediaTypeLabel } from '$lib/utils/labels.util';
import AcerolaMediaRelations from './acerola-media-relations.svelte';

const relation = {
	relationType: 'SEQUEL',
	id: 300,
	mediaType: 'ANIME' as const,
	format: 'MOVIE',
	status: null,
	title: 'Frieren 2',
	coverUrl: null
};

describe('AcerolaMediaRelations', () => {
	it('abre a obra escolhida, mesmo com a mesma obra duas vezes', async () => {
		const onOpen = vi.fn();
		render(AcerolaMediaRelations, {
			props: { data: { relations: [relation, relation] }, events: { onOpen } }
		});
		const buttons = screen.getAllByRole('button', { name: /Frieren 2/ });
		expect(buttons).toHaveLength(2);
		expect(buttons[0]).toHaveTextContent(formatLabel('MOVIE'));
		await userEvent.click(buttons[1]);
		expect(onOpen).toHaveBeenCalledWith(300);
	});

	it('sem formato, mostra o tipo', () => {
		render(AcerolaMediaRelations, {
			props: {
				data: { relations: [{ ...relation, format: null }] },
				events: { onOpen: vi.fn() }
			}
		});
		expect(screen.getByRole('button')).toHaveTextContent(mediaTypeLabel('ANIME'));
	});
});
