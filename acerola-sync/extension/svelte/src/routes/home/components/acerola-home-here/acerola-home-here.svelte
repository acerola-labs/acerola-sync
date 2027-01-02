<script module lang="ts">
	import type { LinkRequest } from '$lib/messaging';
	import type { HerePage } from '$lib/state/app.svelte';

	export type AcerolaHomeHereProps = {
		data: {
			here: HerePage;
			/** Name of the site, as the user knows it. */
			site: string;
		};
		events: {
			onOpen: (mediaId: number) => void;
			/** The page has no media on AniList yet: link it by hand. */
			onLink: (request: LinkRequest) => void;
		};
	};
</script>

<script lang="ts">
	import { m } from '$lib/paraglide/messages';
	import { revealIn } from '$lib/utils/motion.util';
	import LinkIcon from '@lucide/svelte/icons/link';

	let { data, events }: AcerolaHomeHereProps = $props();

	const here = $derived(data.here);
</script>

<!-- Media of the open tab that is not on the list: open it, or link it when AniList has no match. -->
<section use:revealIn class="flex items-center gap-4 rounded-card bg-card p-4" data-here>
	{#if here.resolved?.media.coverUrl}
		<img
			src={here.resolved.media.coverUrl}
			alt=""
			class="h-24 w-16 flex-none rounded-inner object-cover shadow-lift"
		/>
	{/if}
	<div class="flex min-w-0 flex-1 flex-col gap-1">
		<span class="text-[10px] font-bold tracking-widest text-muted-foreground uppercase">
			{m['sync.home.here.label']({ site: data.site })}
		</span>
		<p class="line-clamp-2 text-lg leading-tight font-black tracking-tight">
			{here.resolved?.media.titleUserPreferred ?? here.page.title}
		</p>
		<p class="text-xs text-muted-foreground">
			{here.resolved ? m['sync.home.here.notListed']() : m['sync.home.here.notFound']()}
		</p>
	</div>
	{#if here.resolved}
		<button
			type="button"
			class="h-10 flex-none cursor-pointer rounded-full bg-primary px-4 text-xs font-black text-primary-foreground"
			onclick={() => here.resolved && events.onOpen(here.resolved.media.id)}
		>
			{m['sync.home.here.open']()}
		</button>
	{:else}
		<button
			type="button"
			class="flex h-10 flex-none cursor-pointer items-center gap-1.5 rounded-full bg-primary px-4 text-xs font-black text-primary-foreground"
			onclick={() =>
				events.onLink({
					site: here.page.site,
					identifier: here.page.identifier,
					title: here.page.title,
					mediaType: here.page.mediaType
				})}
		>
			<LinkIcon size={14} />
			{m['sync.home.here.link']()}
		</button>
	{/if}
</section>
