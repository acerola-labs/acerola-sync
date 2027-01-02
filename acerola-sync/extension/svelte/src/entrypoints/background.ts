import { ApiError } from '$lib/api/client';
import { STORAGE_KEYS } from '$lib/constants/storage-keys';
import { onMessage, type ExtensionMessage, type LinkRequest } from '$lib/messaging';
import { checkAiringNow } from '$lib/services/airing/check.service';
import { mediaIdFromNotification } from '$lib/services/airing/notices.service';
import { enabledCustomSites, syncCustomScripts } from '$lib/services/custom-scripts.service';
import { getAuthedApi, saveSession } from '$lib/services/session.service';
import { matchesPattern } from '$lib/tracking/match-pattern';
import { browser } from 'wxt/browser';
import { defineBackground } from 'wxt/utils/define-background';
import { storage } from 'wxt/utils/storage';

const AIRING_ALARM = 'airing-check';
const AIRING_EVERY_MINUTES = 15;

/** Session revoked or expired: clear it so the popup goes back to the login screen. */
async function handleApiError(error: unknown) {
	if (error instanceof ApiError && error.isUnauthorized) {
		await saveSession(null);
		return { status: 'logged-out' as const };
	}
	return {
		status: 'error' as const,
		message: error instanceof Error ? error.message : String(error)
	};
}

async function isSiteDisabled(site: string) {
	const disabled = (await storage.getItem<string[]>(STORAGE_KEYS.disabledSites)) ?? [];
	return disabled.includes(site);
}

function openLinkPage(request: LinkRequest) {
	const params = new URLSearchParams({ link: JSON.stringify(request) });
	return browser.tabs.create({ url: browser.runtime.getURL(`/app.html?${params}`) });
}

/**
 * "Open in Acerola" from the on-site notice: opens the media in the extension popup. The popup
 * reads the pending media when it opens. If the browser does not allow opening the popup from
 * here (Firefox, older Chrome), it falls back to the full page.
 */
async function openMedia(mediaId: number) {
	await storage.setItem(STORAGE_KEYS.pendingMedia, { mediaId, at: Date.now() });
	if (!(await openPopup())) {
		await storage.removeItem(STORAGE_KEYS.pendingMedia);
		await browser.tabs.create({ url: browser.runtime.getURL(`/app.html?media=${mediaId}`) });
	}
}

/** Opens the extension popup. `false` when the browser does not allow it (Firefox, older Chrome). */
async function openPopup(): Promise<boolean> {
	try {
		await (browser.action as { openPopup?: () => Promise<void> }).openPopup!();
		return true;
	} catch {
		return false;
	}
}

async function handle(message: ExtensionMessage) {
	switch (message.type) {
		case 'track:resolve': {
			if (await isSiteDisabled(message.page.site)) return { status: 'disabled' };
			const api = await getAuthedApi();
			if (!api) return { status: 'logged-out' };
			try {
				const { page } = message;
				const resolved = await api.resolve({
					site: page.site,
					identifier: page.identifier,
					title: page.title,
					mediaType: page.mediaType,
					anilistId: page.anilistId
				});
				return resolved ? { status: 'resolved', resolved } : { status: 'unresolved' };
			} catch (error) {
				return handleApiError(error);
			}
		}

		case 'track:progress': {
			const api = await getAuthedApi();
			if (!api) return { status: 'logged-out' };
			try {
				const result = await api.track({
					site: message.page.site,
					mediaId: message.mediaId,
					progress: message.page.progress,
					url: message.page.url
				});
				void checkAiringNow();
				return { status: 'tracked', result };
			} catch (error) {
				return handleApiError(error);
			}
		}

		case 'custom-sites:for-url':
			return (await enabledCustomSites()).filter((site) =>
				matchesPattern(site.matchPattern, message.url)
			);

		case 'custom-sites:refresh':
			await syncCustomScripts();
			return;

		case 'open:link':
			await openLinkPage(message.request);
			return;

		case 'open:media':
			await openMedia(message.mediaId);
			return;

		case 'open:popup':
			if (!(await openPopup()))
				await browser.tabs.create({ url: browser.runtime.getURL('/app.html') });
			return;
	}
}

export default defineBackground(() => {
	console.info('[Background] Acerola Sync service worker started');

	onMessage(handle);

	browser.runtime.onInstalled.addListener(() => void syncCustomScripts());
	browser.runtime.onStartup.addListener(() => void syncCustomScripts());

	// New episode: check on startup, every 15 min and when the popup closes (the progress may
	// have changed there). The alarm survives the service worker going to sleep.
	void browser.alarms.create(AIRING_ALARM, { periodInMinutes: AIRING_EVERY_MINUTES });
	browser.alarms.onAlarm.addListener((alarm) => {
		if (alarm.name === AIRING_ALARM) void checkAiringNow();
	});
	browser.runtime.onConnect.addListener((port) => {
		if (port.name === 'popup') port.onDisconnect.addListener(() => void checkAiringNow());
	});
	browser.notifications.onClicked.addListener((id) => {
		const mediaId = mediaIdFromNotification(id);
		if (mediaId === null) return;
		void browser.notifications.clear(id);
		void openMedia(mediaId);
	});
	void checkAiringNow();
	browser.permissions.onAdded.addListener(() => void syncCustomScripts());
	storage.watch(STORAGE_KEYS.customSites, () => void syncCustomScripts());
});
