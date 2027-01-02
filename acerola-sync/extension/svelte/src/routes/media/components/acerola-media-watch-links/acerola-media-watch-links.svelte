<script module lang="ts">
	import type { MediaType } from '$lib/api/types';
	import type { WatchLink } from '$lib/utils/watch-links.util';

	export type AcerolaMediaWatchLinksProps = {
		data: { mediaType: MediaType; links: WatchLink[] };
	};
</script>

<script lang="ts">
	import AcerolaSiteIcon from '$lib/components/acerola-site-icon/acerola-site-icon.svelte';
	import { m } from '$lib/paraglide/messages';
	import { staggerIn } from '$lib/utils/motion.util';
	import PlayIcon from '@lucide/svelte/icons/play';
	import SearchIcon from '@lucide/svelte/icons/search';

	let { data }: AcerolaMediaWatchLinksProps = $props();

	const unit = (number: number) =>
		data.mediaType === 'ANIME'
			? m['sync.tracking.episode']({ number })
			: m['sync.tracking.chapter']({ number });
</script>

<section class="flex flex-col gap-3" data-watch-links>
	<h2 class="text-lg font-black tracking-tight">
		{data.mediaType === 'ANIME' ? m['sync.media.watch.anime']() : m['sync.media.watch.manga']()}
	</h2>
	<div class="flex flex-col gap-2" use:staggerIn>
		{#each data.links as link (link.key)}
			<a
				href={link.url}
				target="_blank"
				rel="noreferrer"
				class="flex items-center gap-3 rounded-tile bg-card p-2.5 pr-4 transition-colors hover:bg-surface"
			>
				<AcerolaSiteIcon
					data={{ name: link.name, url: link.homepage }}
					ui={{ class: 'size-10' }}
				/>
				<span class="flex min-w-0 flex-1 flex-col">
					<span class="truncate text-sm font-black">{link.name}</span>
					<span class="truncate text-xs text-muted-foreground">
						{#if link.kind === 'continue' && link.progress}
							{m['sync.media.continueAt']({ unit: unit(link.progress) })}
						{:else if link.kind === 'streaming'}
							{m['sync.media.official']()}
						{:else}
							{m['sync.media.searchOn']()}
						{/if}
					</span>
				</span>
				<span
					class="grid size-10 flex-none place-items-center rounded-full {link.kind ===
					'search'
						? 'bg-surface text-foreground'
						: 'bg-primary text-primary-foreground'}"
				>
					<!-- Filled icon and thick stroke: the thin one vanished inside the dot. -->
					{#if link.kind === 'search'}
						<SearchIcon size={16} strokeWidth={3} />
					{:else}
						<!-- Lucide's triangle has its center of mass one unit left of the viewBox center
						     (11 instead of 12), so it looks off inside the dot: translate-x-px nudges it back. -->
						<PlayIcon size={16} strokeWidth={3} class="translate-x-px fill-current" />
					{/if}
				</span>
			</a>
		{/each}
	</div>
</section>
