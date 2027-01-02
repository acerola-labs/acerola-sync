<script module lang="ts">
	import type { Media } from '$lib/api/types';

	export type AcerolaMediaHeroProps = {
		data: { media: Media };
	};
</script>

<script lang="ts">
	import { formatLabel, mediaTypeLabel } from '$lib/utils/labels.util';
	import { revealIn } from '$lib/utils/motion.util';

	let { data }: AcerolaMediaHeroProps = $props();

	const media = $derived(data.media);
	let titleOpen = $state(false);

	// A manga with format "MANGA" would show "Mangá" twice (and a repeated key breaks the `each`).
	const chips = $derived([
		...new Set(
			[
				mediaTypeLabel(media.mediaType),
				media.format && formatLabel(media.format),
				String(media.seasonYear ?? media.startYear ?? '')
			].filter(Boolean)
		)
	]);
</script>

<section use:revealIn class="relative">
	<div
		class="relative h-40 overflow-hidden rounded-card bg-crust"
		style={media.coverColor ? `background-color:${media.coverColor}` : undefined}
	>
		{#if media.bannerUrl ?? media.coverUrl}
			<img
				src={media.bannerUrl ?? media.coverUrl}
				alt=""
				class="h-full w-full object-cover {media.bannerUrl ? '' : 'scale-125 blur-2xl'}"
			/>
		{/if}
		<div class="absolute inset-0 bg-linear-to-t from-scrim/70 to-transparent"></div>
	</div>
	<div class="-mt-16 flex items-end gap-4 px-4">
		{#if media.coverUrl}
			<img
				src={media.coverUrl}
				alt=""
				class="relative h-36 w-24 flex-none rounded-inner object-cover shadow-lift"
				style={media.coverColor ? `background-color:${media.coverColor}` : undefined}
			/>
		{:else}
			<!-- No cover: a plain block instead of the browser's broken image icon. -->
			<div
				class="relative h-36 w-24 flex-none rounded-inner bg-surface shadow-lift"
				style={media.coverColor ? `background-color:${media.coverColor}` : undefined}
			></div>
		{/if}
		<div class="flex min-w-0 flex-wrap gap-1.5 pb-1">
			{#each chips as chip (chip)}
				<span class="rounded-full bg-surface px-2.5 py-1 text-[11px] font-bold">
					{chip}
				</span>
			{/each}
		</div>
	</div>
</section>

<div>
	<!-- A long title takes 3 lines; a tap shows it whole. -->
	<button
		type="button"
		class="block w-full cursor-pointer text-left"
		onclick={() => (titleOpen = !titleOpen)}
		title={media.titleUserPreferred}
	>
		<h1
			class="leading-[1.02] font-black tracking-tighter break-words {media.titleUserPreferred
				.length > 60
				? 'text-2xl'
				: 'text-3xl'} {titleOpen ? '' : 'line-clamp-3'}"
		>
			{media.titleUserPreferred}
		</h1>
	</button>
	{#if media.titleEnglish && media.titleEnglish !== media.titleUserPreferred}
		<p class="mt-1 line-clamp-2 text-sm text-muted-foreground" title={media.titleEnglish}>
			{media.titleEnglish}
		</p>
	{/if}
	{#if media.genres.length}
		<p class="mt-2 text-xs font-semibold text-muted-foreground">
			{media.genres.join(' · ')}
		</p>
	{/if}
</div>
