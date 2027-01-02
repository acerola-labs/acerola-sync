import { render, screen } from '@testing-library/svelte';
import { userEvent } from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { m } from '$lib/paraglide/messages';
import type { CustomSite } from '$lib/api/types';
import AcerolaSettingsCustomSites from './acerola-settings-custom-sites.svelte';

vi.mock('wxt/browser', () => ({
	browser: { runtime: { getURL: (path: string) => `chrome-extension://acerola${path}` } }
}));

const site: CustomSite = {
	id: '1',
	name: 'AnimeFire',
	mediaType: 'ANIME',
	matchPattern: 'https://animefire.one/*',
	urlPattern: '/(?<id>\\w+)/(?<progress>\\d+)',
	titleSelector: 'h1',
	enabled: true,
	searchUrl: null
};

function setup(sites: CustomSite[], missingPermission: string[] = []) {
	const events = {
		onAdd: vi.fn(),
		onGrant: vi.fn(),
		onToggle: vi.fn(),
		onEdit: vi.fn(),
		onDelete: vi.fn()
	};
	render(AcerolaSettingsCustomSites, {
		props: { data: { sites, missingPermission }, events }
	});
	return events;
}

describe('AcerolaSettingsCustomSites', () => {
	it('cada ação avisa qual site', async () => {
		const events = setup([site]);
		await userEvent.click(screen.getByRole('switch'));
		expect(events.onToggle).toHaveBeenCalledWith(site, false);
		await userEvent.click(screen.getByRole('button', { name: /AnimeFire/ }));
		expect(events.onEdit).toHaveBeenCalledWith(site);
		await userEvent.click(screen.getByRole('button', { name: m['sync.common.remove']() }));
		expect(events.onDelete).toHaveBeenCalledWith(site);
	});

	it('só oferece liberar quando falta a permissão', async () => {
		const events = setup([site], ['1']);
		await userEvent.click(
			screen.getByRole('button', { name: m['sync.settings.custom.grant']() })
		);
		expect(events.onGrant).toHaveBeenCalledWith(site);
	});

	it('vazio explica e deixa adicionar', async () => {
		const events = setup([]);
		expect(screen.getByText(m['sync.settings.custom.empty']())).toBeInTheDocument();
		expect(
			screen.queryByRole('button', { name: m['sync.settings.custom.grant']() })
		).toBeNull();
		await userEvent.click(
			screen.getByRole('button', { name: m['sync.settings.custom.add']() })
		);
		expect(events.onAdd).toHaveBeenCalledOnce();
	});
});
