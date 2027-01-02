import type { CustomSite } from '$lib/api/types';
import { STORAGE_KEYS } from '$lib/constants/storage-keys';
import { originPattern } from '$lib/tracking/match-pattern';
import { browser } from 'wxt/browser';
import { storage } from 'wxt/utils/storage';

const CUSTOM_SCRIPT_PREFIX = 'acerola-custom-';

export async function enabledCustomSites(): Promise<CustomSite[]> {
	const sites = (await storage.getItem<CustomSite[]>(STORAGE_KEYS.customSites)) ?? [];
	return sites.filter((site) => site.enabled);
}

/**
 * Registers the generic content script (`custom.content.ts`) on custom sites that already have
 * permission. Without permission Chrome refuses the registration, so those stay out until the
 * user grants it on the settings screen.
 */
export async function syncCustomScripts() {
	if (!browser.scripting?.registerContentScripts) return;

	const registered = await browser.scripting.getRegisteredContentScripts();
	const ours = registered.filter((script) => script.id.startsWith(CUSTOM_SCRIPT_PREFIX));
	if (ours.length) {
		await browser.scripting.unregisterContentScripts({ ids: ours.map((script) => script.id) });
	}

	const scripts = [];
	for (const site of await enabledCustomSites()) {
		const origin = originPattern(site.matchPattern);
		if (!origin || !(await browser.permissions.contains({ origins: [origin] }))) continue;
		scripts.push({
			id: `${CUSTOM_SCRIPT_PREFIX}${site.id}`,
			matches: [site.matchPattern],
			js: ['content-scripts/custom.js'],
			runAt: 'document_idle' as const,
			persistAcrossSessions: true
		});
	}
	if (scripts.length) await browser.scripting.registerContentScripts(scripts);
}
