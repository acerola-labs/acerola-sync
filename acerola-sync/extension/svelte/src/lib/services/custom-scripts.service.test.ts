import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { CustomSite } from '$lib/api/types';

const mocks = vi.hoisted(() => ({
	sites: [] as unknown[],
	browser: { scripting: undefined as unknown, permissions: { contains: async () => true } }
}));
vi.mock('wxt/browser', () => ({ browser: mocks.browser }));
vi.mock('wxt/utils/storage', () => ({ storage: { getItem: async () => mocks.sites } }));

import { enabledCustomSites, syncCustomScripts } from './custom-scripts.service';

const site: CustomSite = {
	id: '1',
	name: 'Leitor',
	mediaType: 'MANGA',
	matchPattern: 'https://leitor.test/*',
	urlPattern: '/(?<id>\\w+)/(?<progress>\\d+)',
	titleSelector: null,
	enabled: true
};
const scripting = () => ({
	getRegisteredContentScripts: vi.fn(async () => []),
	unregisterContentScripts: vi.fn(async () => {}),
	registerContentScripts: vi.fn(async (_scripts: { id: string }[]) => {})
});

describe('custom-scripts.service', () => {
	beforeEach(() => {
		mocks.sites = [site, { ...site, id: '2', enabled: false }];
		mocks.browser.scripting = undefined;
	});

	it('só os sites ligados contam', async () => {
		expect(await enabledCustomSites()).toEqual([site]);
	});

	it('navegador sem a API não quebra', async () => {
		await expect(syncCustomScripts()).resolves.toBeUndefined();
	});

	it('sem script nosso registrado, não pede para remover nada', async () => {
		const api = scripting();
		mocks.browser.scripting = api;
		await syncCustomScripts();
		expect(api.unregisterContentScripts).not.toHaveBeenCalled();
		expect(api.registerContentScripts.mock.calls[0][0].map((script) => script.id)).toEqual([
			'acerola-custom-1'
		]);
	});

	it('sem site ligado, não registra nada', async () => {
		mocks.sites = [];
		const api = scripting();
		mocks.browser.scripting = api;
		await syncCustomScripts();
		expect(api.registerContentScripts).not.toHaveBeenCalled();
	});
});
