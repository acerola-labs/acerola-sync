import { render, screen } from '@testing-library/svelte';
import { describe, expect, it, vi } from 'vitest';
import { m } from '$lib/paraglide/messages';
import type { WatchLink } from '$lib/utils/watch-links.util';

vi.mock('wxt/browser', () => ({
	browser: { runtime: { getURL: (path: string) => `chrome-extension://acerola${path}` } }
}));

import AcerolaMediaWatchLinks from './acerola-media-watch-links.svelte';

const link = (kind: WatchLink['kind'], progress?: number): WatchLink => ({
	key: `${kind}:a`,
	kind,
	name: `Site ${kind}`,
	url: `https://${kind}.test/x`,
	homepage: `https://${kind}.test`,
	progress
});

describe('AcerolaMediaWatchLinks', () => {
	it('cada tipo de link diz o que abre', () => {
		render(AcerolaMediaWatchLinks, {
			props: {
				data: {
					mediaType: 'ANIME',
					links: [link('continue', 7), link('streaming'), link('search')]
				}
			}
		});
		expect(screen.getByRole('heading')).toHaveTextContent(m['sync.media.watch.anime']());
		const [first, second, third] = screen.getAllByRole('link');
		expect(first).toHaveAttribute('href', 'https://continue.test/x');
		expect(first).toHaveTextContent(
			m['sync.media.continueAt']({ unit: m['sync.tracking.episode']({ number: 7 }) })
		);
		expect(second).toHaveTextContent(m['sync.media.official']());
		expect(third).toHaveTextContent(m['sync.media.searchOn']());
	});

	it('mangá fala em capítulo', () => {
		render(AcerolaMediaWatchLinks, {
			props: { data: { mediaType: 'MANGA', links: [link('continue', 12)] } }
		});
		expect(screen.getByRole('heading')).toHaveTextContent(m['sync.media.watch.manga']());
		expect(screen.getByRole('link')).toHaveTextContent(
			m['sync.tracking.chapter']({ number: 12 })
		);
	});
});
