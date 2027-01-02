<script lang="ts">
	import { ApiError } from '$lib/api/client';
	import type { CustomSite, Entry, EntryStatus, LastVisit, Media } from '$lib/api/types';
	import AcerolaConfirmDialog from '$lib/components/acerola-confirm-dialog/acerola-confirm-dialog.svelte';
	import { STORAGE_KEYS } from '$lib/constants/storage-keys';
	import { m } from '$lib/paraglide/messages';
	import { app } from '$lib/state/app.svelte';
	import { totalUnits } from '$lib/utils/media.util';
	import { spinWhile } from '$lib/utils/motion.util';
	import { watchLinks } from '$lib/utils/watch-links.util';
	import ArrowLeftIcon from '@lucide/svelte/icons/arrow-left';
	import ExternalLinkIcon from '@lucide/svelte/icons/external-link';
	import RefreshIcon from '@lucide/svelte/icons/refresh-cw';
	import TrashIcon from '@lucide/svelte/icons/trash-2';
	import XIcon from '@lucide/svelte/icons/x';
	import { onMount } from 'svelte';
	import { toast } from 'svelte-sonner';
	import { storage } from 'wxt/utils/storage';
	import AcerolaMediaHero from './components/acerola-media-hero/acerola-media-hero.svelte';
	import AcerolaMediaInfo from './components/acerola-media-info/acerola-media-info.svelte';
	import AcerolaMediaListEditor from './components/acerola-media-list-editor/acerola-media-list-editor.svelte';
	import AcerolaMediaRelations from './components/acerola-media-relations/acerola-media-relations.svelte';
	import AcerolaMediaStats from './components/acerola-media-stats/acerola-media-stats.svelte';
	import AcerolaMediaWatchLinks from './components/acerola-media-watch-links/acerola-media-watch-links.svelte';

	let { mediaId }: { mediaId: number } = $props();

	let media = $state<Media | null>(null);
	let entry = $state<Entry | null>(null);
	let status = $state<EntryStatus>('PLANNING');
	let progress = $state(0);
	let score = $state(0);
	let saving = $state(false);
	let expanded = $state(false);
	let confirmRemove = $state({ open: false });
	let visits = $state<LastVisit[]>([]);
	let customSites = $state<CustomSite[]>([]);
	let syncing = $state(false);

	const total = $derived(media ? totalUnits(media) : null);
	const changed = $derived(
		!entry || entry.status !== status || entry.progress !== progress || entry.score !== score
	);
	const description = $derived(media?.description?.replace(/<[^>]+>/g, '').trim() ?? '');
	const links = $derived(media ? watchLinks(media, visits, customSites) : []);
	const otherLinks = $derived(
		(media?.externalLinks ?? []).filter((link) => link.kind !== 'STREAMING')
	);

	function fill(next: Entry | null) {
		entry = next;
		status = next?.status ?? 'PLANNING';
		progress = next?.progress ?? 0;
		score = next?.score ?? 0;
	}

	onMount(async () => {
		// Custom sites (for "open on site"): what the app already stored on startup.
		void (async () => {
			try {
				customSites = (await storage.getItem<CustomSite[]>(STORAGE_KEYS.customSites)) ?? [];
			} catch {
				customSites = [];
			}
		})();
		try {
			const detail = await app.api!.media(mediaId);
			media = detail.media;
			visits = detail.visits ?? [];
			fill(detail.entry);
		} catch (error) {
			await app.failScreen(error);
		}
	});

	async function syncNow() {
		if (!app.api || syncing) return;
		syncing = true;
		try {
			const detail = await app.api.syncEntry(mediaId);
			media = detail.media;
			visits = detail.visits ?? [];
			fill(detail.entry);
			if (detail.entry?.dirty) toast.warning(m['sync.home.savedPending']());
			else toast.success(m['sync.media.synced']());
		} catch (error) {
			await app.handleError(error);
		} finally {
			syncing = false;
		}
	}

	function changeProgress(next: number) {
		progress = next;
		// Changing the progress of something planned already counts as starting, like on AniList.
		if (status === 'PLANNING' && next > 0) status = 'CURRENT';
		if (total && next >= total) status = 'COMPLETED';
	}

	async function save() {
		if (!app.api) return;
		saving = true;
		try {
			const saved = await app.api.updateEntry(mediaId, { status, progress, score });
			fill(saved);
			if (saved.pending) toast.warning(m['sync.home.savedPending']());
			else toast.success(m['sync.media.saved']());
		} catch (error) {
			await app.handleError(error);
		} finally {
			saving = false;
		}
	}

	async function remove() {
		// The dialog's "Remove" does not close by itself (bits-ui); without this the screen got stuck.
		confirmRemove = { open: false };
		if (!app.api) return;
		try {
			await app.api.deleteEntry(mediaId);
			fill(null);
			toast.success(m['sync.media.removed']());
		} catch (error) {
			// It had already left the list (another device, another click): the result is the same.
			if (error instanceof ApiError && error.status === 404) fill(null);
			else await app.handleError(error);
		}
	}
</script>

<div class="flex flex-col gap-5 pb-4">
	<div class="flex items-center">
		<button
			type="button"
			class="flex size-10 cursor-pointer items-center justify-center rounded-full bg-surface transition-transform hover:scale-105"
			onclick={() => app.back()}
			aria-label={m['sync.common.back']()}
		>
			{#if app.mode === 'page'}<XIcon size={18} />{:else}<ArrowLeftIcon size={18} />{/if}
		</button>
		<div class="flex-1"></div>
		{#if media}
			<button
				type="button"
				class="mr-2 flex size-10 cursor-pointer items-center justify-center rounded-full bg-surface transition-transform hover:scale-105 disabled:cursor-wait"
				onclick={syncNow}
				disabled={syncing}
				aria-label={m['sync.media.sync']()}
				title={m['sync.media.sync']()}
				data-sync-entry
			>
				<span class="flex" use:spinWhile={syncing}><RefreshIcon size={16} /></span>
			</button>
		{/if}
		{#if media?.siteUrl}
			<a
				href={media.siteUrl}
				target="_blank"
				rel="noreferrer"
				class="flex h-10 items-center gap-2 rounded-full bg-surface px-4 text-xs font-bold transition-transform hover:scale-105"
			>
				AniList <ExternalLinkIcon size={14} />
			</a>
		{/if}
	</div>

	{#if media}
		<AcerolaMediaHero data={{ media }} />

		<AcerolaMediaStats data={{ media, entry }} />

		<AcerolaMediaListEditor
			data={{ media, entry, status, progress, score, changed }}
			events={{
				onStatusChange: (next) => (status = next),
				onProgressChange: changeProgress,
				onScoreChange: (next) => (score = next),
				onSave: save,
				onRemove: () => (confirmRemove = { open: true })
			}}
			ui={{ saving }}
		/>

		{#if links.length}
			<AcerolaMediaWatchLinks data={{ mediaType: media.mediaType, links }} />
		{/if}

		<AcerolaMediaInfo data={{ media }} />

		{#if description}
			<section class="flex flex-col gap-2">
				<h2 class="text-lg font-black tracking-tight">{m['sync.media.synopsis']()}</h2>
				<p
					class="text-sm leading-relaxed whitespace-pre-line text-muted-foreground {expanded
						? ''
						: 'line-clamp-4'}"
				>
					{description}
				</p>
				<button
					type="button"
					class="w-fit cursor-pointer text-xs font-bold text-primary"
					onclick={() => (expanded = !expanded)}
				>
					{expanded ? m['sync.media.less']() : m['sync.media.more']()}
				</button>
			</section>
		{/if}
		{#if media.relations?.length}
			<AcerolaMediaRelations
				data={{ relations: media.relations }}
				events={{ onOpen: (id) => app.push({ name: 'media', mediaId: id }) }}
			/>
		{/if}

		{#if otherLinks.length}
			<section class="flex flex-col gap-3">
				<h2 class="text-lg font-black tracking-tight">{m['sync.media.links']()}</h2>
				<div class="flex flex-wrap gap-1.5">
					{#each otherLinks as link, index (`${index}:${link.url}`)}
						<a
							href={link.url}
							target="_blank"
							rel="noreferrer"
							class="flex h-8 max-w-full items-center gap-1.5 rounded-full bg-surface px-3 text-xs font-bold transition-colors hover:bg-mantle"
						>
							<span class="truncate">{link.site}</span>
							<ExternalLinkIcon size={12} class="flex-none" />
						</a>
					{/each}
				</div>
			</section>
		{/if}
	{:else}
		<div class="h-40 animate-pulse rounded-card bg-surface"></div>
		<div class="h-8 w-2/3 animate-pulse rounded-full bg-surface"></div>
	{/if}
</div>

<AcerolaConfirmDialog
	bind:state={confirmRemove}
	data={{
		title: m['sync.media.remove.title'](),
		description: m['sync.media.remove.description'](),
		cancelText: m['sync.common.cancel'](),
		actionText: m['sync.media.remove.label'](),
		icon: TrashIcon
	}}
	events={{ onAction: remove }}
/>
