import { render, screen } from '@testing-library/svelte';
import { describe, expect, it, vi } from 'vitest';
import { m } from '$lib/paraglide/messages';
import { statusLabel } from '$lib/utils/labels.util';
import AcerolaHomeStats from './acerola-home-stats.svelte';

const tile = (label: string) => screen.getByText(label).parentElement;

describe('AcerolaHomeStats', () => {
	it('soma revendo em assistindo e largado em pausado, só do tipo aberto', async () => {
		render(AcerolaHomeStats, {
			props: {
				data: {
					mediaType: 'ANIME',
					counts: [
						{ mediaType: 'ANIME', status: 'CURRENT', count: 2 },
						{ mediaType: 'ANIME', status: 'REPEATING', count: 3 },
						{ mediaType: 'ANIME', status: 'PAUSED', count: 4 },
						{ mediaType: 'ANIME', status: 'DROPPED', count: 5 },
						{ mediaType: 'MANGA', status: 'COMPLETED', count: 90 }
					]
				}
			}
		});
		// The number counts up, so wait for the end of the animation.
		await vi.waitFor(
			() => {
				expect(tile(statusLabel('CURRENT', 'ANIME'))).toHaveTextContent(/5$/);
				expect(tile(m['sync.home.onHold']())).toHaveTextContent(/9$/);
			},
			{ timeout: 3000 }
		);
		expect(tile(statusLabel('COMPLETED', 'ANIME'))).toHaveTextContent(/0$/);
	});
});
