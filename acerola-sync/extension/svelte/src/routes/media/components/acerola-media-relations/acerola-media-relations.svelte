<script module lang="ts">
	import type { Media } from '$lib/api/types';

	export type AcerolaMediaRelationsProps = {
		data: { relations: NonNullable<Media['relations']> };
		events: { onOpen: (mediaId: number) => void };
	};
</script>

<script lang="ts">
	import { m } from '$lib/paraglide/messages';
	import { formatLabel, mediaTypeLabel, relationLabel } from '$lib/utils/labels.util';

	let { data, events }: AcerolaMediaRelationsProps = $props();
</script>

<section class="flex flex-col gap-3" data-relations>
	<h2 class="text-lg font-black tracking-tight">{m['sync.media.related']()}</h2>
	<div class="flex flex-col gap-2">
		{#each data.relations as relation, index (`${index}:${relation.id}`)}
			<button
				type="button"
				class="flex cursor-pointer items-center gap-3 rounded-tile bg-card p-2 pr-4 text-left transition-colors hover:bg-surface"
				onclick={() => events.onOpen(relation.id)}
			>
				{#if relation.coverUrl}
					<img
						src={relation.coverUrl}
						alt=""
						class="h-16 w-11 flex-none rounded-inner object-cover"
					/>
				{:else}
					<span class="h-16 w-11 flex-none rounded-inner bg-surface"></span>
				{/if}
				<span class="flex min-w-0 flex-col">
					<span
						class="text-[10px] font-bold tracking-widest text-muted-foreground uppercase"
					>
						{relationLabel(relation.relationType)} · {relation.format
							? formatLabel(relation.format)
							: mediaTypeLabel(relation.mediaType)}
					</span>
					<span class="line-clamp-2 text-sm font-black" title={relation.title}>
						{relation.title}
					</span>
				</span>
			</button>
		{/each}
	</div>
</section>
