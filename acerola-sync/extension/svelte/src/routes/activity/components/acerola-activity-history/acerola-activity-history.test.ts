import { render, screen } from '@testing-library/svelte';
import { userEvent } from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { HistoryItem } from '$lib/api/types';
import { m } from '$lib/paraglide/messages';
import AcerolaActivityHistory from './acerola-activity-history.svelte';

const item = {
	id: 1,
	mediaId: 5,
	title: 'Frieren',
	coverUrl: null,
	source: 'MANUAL',
	previous: 2,
	progress: 3,
	createdAt: '2026-11-07T12:00:00Z'
} as HistoryItem;

describe('AcerolaActivityHistory', () => {
	it('mostra o avanço e de onde veio, e abre a obra', async () => {
		const onOpen = vi.fn();
		render(AcerolaActivityHistory, {
			props: {
				data: {
					items: [
						item,
						{ ...item, id: 2, source: 'custom:7' },
						{ ...item, id: 3, source: 'netflix' }
					]
				},
				events: { onOpen }
			}
		});
		const [manual, custom, builtIn] = screen.getAllByRole('button');
		expect(manual).toHaveTextContent('2 → 3');
		expect(manual).toHaveTextContent(m['sync.activity.source.manual']());
		expect(custom).toHaveTextContent(m['sync.activity.source.custom']());
		expect(builtIn).toHaveTextContent('netflix');
		await userEvent.click(manual);
		expect(onOpen).toHaveBeenCalledWith(5);
	});

	it('vazio explica o que aparece ali', () => {
		render(AcerolaActivityHistory, {
			props: { data: { items: [] }, events: { onOpen: vi.fn() } }
		});
		expect(screen.getByText(m['sync.activity.history.empty']())).toBeInTheDocument();
	});
});
