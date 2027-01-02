<script module lang="ts">
	import type { SyncRun } from '$lib/api/types';

	export type AcerolaActivityStatusCardProps = {
		data: {
			/** The last sync, or the one running; `null` before the first. */
			run: SyncRun | null;
			running: boolean;
		};
		events: { onSync: (full: boolean) => void };
	};
</script>

<script lang="ts">
	import { m } from '$lib/paraglide/messages';
	import { relativeAge } from '$lib/utils/greeting.util';
	import { syncModeLabel } from '$lib/utils/labels.util';
	import { revealIn, spinWhile } from '$lib/utils/motion.util';
	import { formatDateTime } from '$lib/utils/time.util';
	import RefreshCwIcon from '@lucide/svelte/icons/refresh-cw';

	let { data, events }: AcerolaActivityStatusCardProps = $props();

	const current = $derived(data.run);
	const running = $derived(data.running);
</script>

<!-- Large, colored by the result, with the sync button. -->
<section
	use:revealIn
	class="flex flex-col gap-4 rounded-card p-5 {running
		? 'bg-primary-soft text-primary'
		: current?.status === 'FAILED'
			? 'bg-destructive-soft text-destructive'
			: 'bg-success-soft text-success'}"
>
	<div class="flex items-start justify-between gap-3">
		<div>
			<p class="text-[11px] font-bold tracking-widest uppercase opacity-80">
				{current ? syncModeLabel(current.mode) : m['sync.activity.never']()}
			</p>
			<p class="mt-1 text-3xl leading-none font-black tracking-tight">
				{running
					? m['sync.activity.running']()
					: current?.status === 'FAILED'
						? m['sync.activity.failed']()
						: m['sync.activity.upToDate']()}
			</p>
			{#if current && !running}
				<p class="mt-2 text-xs font-semibold opacity-80">
					{m['sync.activity.ago']({
						age: relativeAge(current.finishedAt ?? current.startedAt) ?? ''
					})}
					· {formatDateTime(current.startedAt)}
				</p>
			{/if}
		</div>
		<span
			use:spinWhile={running}
			class="flex size-12 flex-none items-center justify-center rounded-full bg-background/40"
		>
			<RefreshCwIcon size={22} />
		</span>
	</div>

	{#if current && !running}
		<div class="flex flex-wrap gap-1.5 text-[11px] font-bold">
			<span class="rounded-full bg-background/40 px-2.5 py-1">
				{m['sync.activity.pulled']({ count: current.entriesPulled })}
			</span>
			<span class="rounded-full bg-background/40 px-2.5 py-1">
				{m['sync.activity.pushed']({ count: current.entriesPushed })}
			</span>
			<span class="rounded-full bg-background/40 px-2.5 py-1">
				{m['sync.activity.requests']({ count: current.anilistRequests })}
			</span>
		</div>
	{/if}

	<div class="flex gap-2">
		<button
			type="button"
			class="h-11 flex-1 cursor-pointer rounded-full bg-foreground text-sm font-black text-background transition-transform active:scale-[0.98] disabled:cursor-wait disabled:opacity-60"
			disabled={running}
			onclick={() => events.onSync(false)}
		>
			{m['sync.activity.syncNow']()}
		</button>
		<button
			type="button"
			class="h-11 cursor-pointer rounded-full bg-background/40 px-4 text-xs font-bold transition-transform active:scale-[0.98] disabled:cursor-wait disabled:opacity-60"
			disabled={running}
			onclick={() => events.onSync(true)}
			title={m['sync.activity.full.hint']()}
		>
			{m['sync.activity.full.label']()}
		</button>
	</div>
</section>
