<script module lang="ts">
	import type { Media } from '$lib/api/types';

	export type AcerolaMediaInfoProps = {
		data: { media: Media };
	};
</script>

<script lang="ts">
	import { m } from '$lib/paraglide/messages';
	import {
		formatLabel,
		humanizeEnum,
		mediaStatusLabel,
		seasonLabel
	} from '$lib/utils/labels.util';
	import { totalUnits } from '$lib/utils/media.util';

	let { data }: AcerolaMediaInfoProps = $props();

	const media = $derived(data.media);
	const total = $derived(totalUnits(media));

	// AniList dates are calendar days: format without a time zone so it does not become the day before.
	const dateFormat = new Intl.DateTimeFormat(undefined, {
		day: 'numeric',
		month: 'short',
		year: 'numeric',
		timeZone: 'UTC'
	});
	const formatDate = (value: string | null | undefined) =>
		value ? dateFormat.format(new Date(`${value}T00:00:00Z`)) : null;

	const info = $derived.by(() => {
		const rows: [string, string | null | undefined][] = [
			[m['sync.media.info.format'](), media.format && formatLabel(media.format)],
			[
				media.mediaType === 'ANIME'
					? m['sync.media.episodes.label']()
					: m['sync.media.chapters.label'](),
				total ? String(total) : null
			],
			[m['sync.media.info.volumes'](), media.volumes ? String(media.volumes) : null],
			[
				m['sync.media.info.duration'](),
				media.duration ? m['sync.media.duration.value']({ minutes: media.duration }) : null
			],
			[m['sync.media.info.status'](), media.status && mediaStatusLabel(media.status)],
			[m['sync.media.info.start'](), formatDate(media.startDate)],
			[m['sync.media.info.end'](), formatDate(media.endDate)],
			[
				m['sync.media.info.season'](),
				media.season
					? `${seasonLabel(media.season)} ${media.seasonYear ?? ''}`.trim()
					: null
			],
			[m['sync.media.info.studios'](), media.studios?.join(', ')],
			[m['sync.media.info.source'](), media.source && humanizeEnum(media.source)],
			[m['sync.media.info.synonyms'](), media.synonyms.slice(0, 3).join(' · ')]
		];
		return rows.filter((row): row is [string, string] => !!row[1]);
	});
</script>

{#if info.length}
	<section class="flex flex-col gap-3 rounded-card bg-card p-4" data-media-info>
		<h2 class="text-lg font-black tracking-tight">{m['sync.media.info.label']()}</h2>
		<dl class="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
			{#each info as [label, value] (label)}
				<dt class="font-bold text-muted-foreground">{label}</dt>
				<dd class="min-w-0 font-semibold break-words">{value}</dd>
			{/each}
		</dl>
	</section>
{/if}
