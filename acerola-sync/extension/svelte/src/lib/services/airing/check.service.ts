import type { Api } from '$lib/api/client';
import type { EntryWithMedia } from '$lib/api/types';
import { STORAGE_KEYS } from '$lib/constants/storage-keys';
import { m } from '$lib/paraglide/messages';
import { getAuthedApi } from '$lib/services/session.service';
import { browser } from 'wxt/browser';
import { storage } from 'wxt/utils/storage';
import {
	addNotifications,
	checkAiring,
	checkPlanned,
	noticeMessage,
	notificationId,
	type Notice,
	type NotificationItem,
	type PlannedState
} from './notices.service';

/** Server page size for the lists the check reads. */
const ENTRIES_PAGE = 200;

/** Every entry of a status (anime and manga), page by page. */
async function allEntries(api: Api, status: string): Promise<EntryWithMedia[]> {
	const all: EntryWithMedia[] = [];
	for (let offset = 0; ; offset += ENTRIES_PAGE) {
		const page = await api.entries({ status, limit: ENTRIES_PAGE, offset });
		all.push(...page);
		if (page.length < ENTRIES_PAGE) return all;
	}
}

/** Stores the notices for the screen and sends them through the system. */
async function notify(fresh: Notice[]) {
	if (!fresh.length) return;
	const saved = (await storage.getItem<NotificationItem[]>(STORAGE_KEYS.notifications)) ?? [];
	await storage.setItem(STORAGE_KEYS.notifications, addNotifications(saved, fresh, Date.now()));
	for (const notice of fresh) {
		await browser.notifications.create(notificationId(notice), {
			type: 'basic',
			iconUrl: browser.runtime.getURL('/icon/128.png'),
			title: notice.title,
			message: noticeMessage(notice)
		});
	}
}

/** Icon badge: how many media have a new episode beyond the progress. */
async function setBadge(count: number) {
	await browser.action.setBadgeText({ text: count > 0 ? String(count) : '' });
	await browser.action.setBadgeBackgroundColor({ color: '#40a02b' }); // design-allow: icon badge color (browser API, no CSS); theme green
	await browser.action.setTitle({
		title: count > 0 ? m['sync.airing.badge']({ count }) : 'Acerola Sync'
	});
}

/**
 * Checks what aired for the anime in progress (badge and a notice per episode aired since the
 * last check) and what changed for the planned titles (premiere date, delay, release,
 * cancellation). Clicking a notice opens the media.
 */
export async function checkAiringNow() {
	const api = await getAuthedApi();
	if (!api) return setBadge(0);
	try {
		const lists = await Promise.all(
			(['CURRENT', 'REPEATING'] as const).map((status) =>
				api.entries({ mediaType: 'ANIME', status, limit: ENTRIES_PAGE })
			)
		);
		const seen = (await storage.getItem<Record<string, number>>(STORAGE_KEYS.airingSeen)) ?? {};
		const result = checkAiring(lists.flat(), seen, Date.now());
		await storage.setItem(STORAGE_KEYS.airingSeen, result.seen);
		await setBadge(result.behind);
		await notify(result.fresh);
	} catch (error) {
		console.warn('[Background] Airing check failed', error);
	}
	try {
		const planned = await allEntries(api, 'PLANNING');
		const seen =
			(await storage.getItem<Record<string, PlannedState>>(STORAGE_KEYS.plannedSeen)) ?? {};
		const result = checkPlanned(planned, seen, Date.now());
		await storage.setItem(STORAGE_KEYS.plannedSeen, result.seen);
		await notify(result.fresh);
	} catch (error) {
		console.warn('[Background] Planned check failed', error);
	}
}
