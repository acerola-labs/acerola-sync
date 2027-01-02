import { render, screen } from '@testing-library/svelte';
import { userEvent } from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { m } from '$lib/paraglide/messages';
import AcerolaTypeTabs from './acerola-type-tabs.svelte';

describe('AcerolaTypeTabs', () => {
	it('marca o tipo ativo e avisa a troca', async () => {
		const onSelect = vi.fn();
		render(AcerolaTypeTabs, {
			props: { data: { active: 'ANIME', label: 'Tipo' }, events: { onSelect } }
		});
		expect(screen.getByRole('tablist', { name: 'Tipo' })).toBeInTheDocument();
		expect(screen.getByRole('tab', { selected: true })).toHaveTextContent(
			m['sync.media.type.anime']()
		);
		await userEvent.click(screen.getByRole('tab', { name: m['sync.media.type.manga']() }));
		expect(onSelect).toHaveBeenCalledWith('MANGA');
	});

	it('na página cheia as palavras ficam maiores', () => {
		render(AcerolaTypeTabs, {
			props: {
				data: { active: 'MANGA', label: 'Tipo' },
				events: { onSelect: vi.fn() },
				ui: { large: true }
			}
		});
		expect(screen.getByRole('tab', { selected: true })).toHaveClass('text-6xl');
	});
});
