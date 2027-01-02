<script module lang="ts">
	import type { HistoryItem } from '$lib/api/types';

	export type AcerolaActivityHistoryProps = {
		data: { items: HistoryItem[] };
		events: { onOpen: (mediaId: number) => void };
	};
</script>

<script lang="ts">
	import AcerolaEmptyState from '$lib/components/acerola-empty-state/acerola-empty-state.svelte';
	import { m } from '$lib/paraglide/messages';
	import { staggerIn } from '$lib/utils/motion.util';
	import { formatDateTime } from '$lib/utils/time.util';

	let { data, events }: AcerolaActivityHistoryProps = $props();

	function sourceLabel(source: string) {
		if (source === 'MANUAL') return m['sync.activity.source.manual']();
		if (source.startsWith('custom:')) return m['sync.activity.source.custom']();
		return source;
	}
</script>

{#if data.items.length === 0}
	<AcerolaEmptyState
		data={{
			title: m['sync.activity.history.empty'](),
			hint: m['sync.activity.history.hint']()
		}}
	/>
{:else}
	<ol class="flex flex-col gap-1" use:staggerIn>
		{#each data.items as item (item.id)}
			<li>
				<button
					type="button"
					class="flex w-full cursor-pointer items-center gap-3 rounded-tile p-2 text-left transition-colors hover:bg-surface"
					onclick={() => events.onOpen(item.mediaId)}
				>
					<img
						src={item.coverUrl ?? ''}
						alt=""
						class="h-20 w-14 flex-none rounded-inner bg-surface object-cover shadow-lift"
					/>
					<div class="min-w-0 flex-1">
						<p class="line-clamp-2 text-sm leading-tight font-bold">{item.title}</p>
						<p class="text-xs text-muted-foreground">
							{sourceLabel(item.source)} · {formatDateTime(item.createdAt)}
						</p>
					</div>
					<span
						class="flex-none rounded-full bg-surface px-2.5 py-1 text-xs font-black tabular-nums"
					>
						{item.previous} → {item.progress}
					</span>
				</button>
			</li>
		{/each}
	</ol>
{/if}
