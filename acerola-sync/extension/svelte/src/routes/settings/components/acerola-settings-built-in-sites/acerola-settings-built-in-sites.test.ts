import { render, screen, within } from '@testing-library/svelte';
import { userEvent } from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { BUILT_IN_SITES } from '$lib/tracking/registry';
import AcerolaSettingsBuiltInSites from './acerola-settings-built-in-sites.svelte';

vi.mock('wxt/browser', () => ({
	browser: { runtime: { getURL: (path: string) => `chrome-extension://acerola${path}` } }
}));

describe('AcerolaSettingsBuiltInSites', () => {
	it('lista todos os sites e avisa o que foi desligado ou ligado', async () => {
		const [off, on] = BUILT_IN_SITES;
		const events = { onToggle: vi.fn(), onStepDelay: vi.fn() };
		render(AcerolaSettingsBuiltInSites, {
			props: { data: { disabledSites: [off.id], mangaDelay: 10 }, events }
		});
		expect(screen.getAllByRole('listitem')).toHaveLength(BUILT_IN_SITES.length);
		const toggle = (name: string) =>
			within(screen.getByText(name).closest('li')!).getByRole('switch');
		await userEvent.click(toggle(off.name));
		expect(events.onToggle).toHaveBeenLastCalledWith(off.id, true);
		await userEvent.click(toggle(on.name));
		expect(events.onToggle).toHaveBeenLastCalledWith(on.id, false);
	});

	it('a espera anda de 5 em 5 segundos', async () => {
		const events = { onToggle: vi.fn(), onStepDelay: vi.fn() };
		render(AcerolaSettingsBuiltInSites, {
			props: { data: { disabledSites: [], mangaDelay: 10 }, events }
		});
		expect(screen.getByText('10s')).toBeInTheDocument();
		await userEvent.click(screen.getByRole('button', { name: '-5' }));
		await userEvent.click(screen.getByRole('button', { name: '+5' }));
		expect(events.onStepDelay.mock.calls).toEqual([[-5], [5]]);
	});
});
