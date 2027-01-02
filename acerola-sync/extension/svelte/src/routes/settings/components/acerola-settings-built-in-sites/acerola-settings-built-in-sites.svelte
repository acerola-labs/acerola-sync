<script module lang="ts">
	export type AcerolaSettingsBuiltInSitesProps = {
		data: {
			/** Ids of the sites turned off. */
			disabledSites: string[];
			/** Seconds on the page before a chapter counts as read. */
			mangaDelay: number;
		};
		events: {
			onToggle: (id: string, enabled: boolean) => void;
			onStepDelay: (delta: number) => void;
		};
	};
</script>

<script lang="ts">
	import AcerolaSection from '$lib/components/acerola-section/acerola-section.svelte';
	import AcerolaSiteIcon from '$lib/components/acerola-site-icon/acerola-site-icon.svelte';
	import AcerolaSwitch from '$lib/components/acerola-switch/acerola-switch.svelte';
	import { m } from '$lib/paraglide/messages';
	import { BUILT_IN_SITES } from '$lib/tracking/registry';
	import { mediaTypeLabel } from '$lib/utils/labels.util';
	import { staggerIn } from '$lib/utils/motion.util';
	import MinusIcon from '@lucide/svelte/icons/minus';
	import PlusIcon from '@lucide/svelte/icons/plus';

	let { data, events }: AcerolaSettingsBuiltInSitesProps = $props();
</script>

<AcerolaSection
	data={{ title: m['sync.settings.sites.label'](), hint: m['sync.settings.sites.hint']() }}
>
	<ul class="flex flex-col gap-1.5" use:staggerIn>
		{#each BUILT_IN_SITES as site (site.id)}
			<li class="flex items-center gap-3 rounded-tile bg-card p-2.5 pr-4">
				<AcerolaSiteIcon data={{ name: site.name, url: site.homepage }} />
				<div class="min-w-0 flex-1">
					<p class="truncate text-sm font-bold">{site.name}</p>
					<p class="text-xs text-muted-foreground">
						{mediaTypeLabel(site.mediaType)} ·
						{site.trigger === 'video'
							? m['sync.settings.trigger.video']()
							: m['sync.settings.trigger.delay']()}
					</p>
				</div>
				<AcerolaSwitch
					state={{ checked: !data.disabledSites.includes(site.id) }}
					events={{ onCheckedChange: (checked) => events.onToggle(site.id, checked) }}
				/>
			</li>
		{/each}
	</ul>

	<div class="flex items-center justify-between gap-3 rounded-tile bg-card p-2.5 pl-4">
		<div class="min-w-0">
			<p class="text-sm font-bold">{m['sync.settings.manga.delay']()}</p>
			<p class="text-xs text-muted-foreground">{m['sync.settings.manga.delayHint']()}</p>
		</div>
		<div class="flex items-center gap-1 rounded-full bg-surface p-1">
			<button
				type="button"
				class="flex size-8 cursor-pointer items-center justify-center rounded-full bg-background"
				onclick={() => events.onStepDelay(-5)}
				aria-label="-5"
			>
				<MinusIcon size={14} />
			</button>
			<span class="w-12 text-center text-sm font-black tabular-nums">{data.mangaDelay}s</span>
			<button
				type="button"
				class="flex size-8 cursor-pointer items-center justify-center rounded-full bg-background"
				onclick={() => events.onStepDelay(5)}
				aria-label="+5"
			>
				<PlusIcon size={14} />
			</button>
		</div>
	</div>
</AcerolaSection>
