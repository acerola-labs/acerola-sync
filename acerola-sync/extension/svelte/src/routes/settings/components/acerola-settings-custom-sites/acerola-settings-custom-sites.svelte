<script module lang="ts">
	import type { CustomSite } from '$lib/api/types';

	export type AcerolaSettingsCustomSitesProps = {
		data: {
			sites: CustomSite[];
			/** Ids turned on without the domain permission: the script does not run there. */
			missingPermission: string[];
		};
		/**
		 * `onGrant` and `onToggle` ask the browser for the domain permission: they must be called
		 * inside the click, never after an `await`.
		 */
		events: {
			onAdd: () => void;
			onGrant: (site: CustomSite) => void;
			onToggle: (site: CustomSite, enabled: boolean) => void;
			onEdit: (site: CustomSite) => void;
			onDelete: (site: CustomSite) => void;
		};
	};
</script>

<script lang="ts">
	import AcerolaSection from '$lib/components/acerola-section/acerola-section.svelte';
	import AcerolaSiteIcon from '$lib/components/acerola-site-icon/acerola-site-icon.svelte';
	import AcerolaSwitch from '$lib/components/acerola-switch/acerola-switch.svelte';
	import { m } from '$lib/paraglide/messages';
	import PencilIcon from '@lucide/svelte/icons/pencil';
	import PlusIcon from '@lucide/svelte/icons/plus';
	import Trash2Icon from '@lucide/svelte/icons/trash-2';

	let { data, events }: AcerolaSettingsCustomSitesProps = $props();
</script>

<AcerolaSection
	data={{
		title: m['sync.settings.custom.title.label'](),
		hint: m['sync.settings.custom.hint']()
	}}
>
	{#snippet actions()}
		<button
			type="button"
			class="flex h-9 cursor-pointer items-center gap-1.5 rounded-full bg-foreground px-4 text-xs font-black text-background"
			onclick={events.onAdd}
		>
			<PlusIcon size={14} />
			{m['sync.settings.custom.add']()}
		</button>
	{/snippet}

	{#if data.sites.length}
		<ul class="flex flex-col gap-1.5">
			{#each data.sites as site (site.id)}
				<li class="flex items-center gap-3 rounded-tile bg-card p-2.5 pr-3">
					<AcerolaSiteIcon data={{ name: site.name, url: site.matchPattern }} />
					<div class="min-w-0 flex-1">
						<p class="truncate text-sm font-bold">{site.name}</p>
						<p class="truncate font-mono text-[11px] text-muted-foreground">
							{site.matchPattern}
						</p>
						{#if data.missingPermission.includes(site.id)}
							<button
								type="button"
								class="mt-1 flex h-6 cursor-pointer items-center gap-1 rounded-full bg-warning-soft px-2.5 text-[11px] font-bold text-warning"
								onclick={() => events.onGrant(site)}
								data-grant-site={site.id}
							>
								{m['sync.settings.custom.grant']()}
							</button>
						{/if}
					</div>
					<AcerolaSwitch
						state={{ checked: site.enabled }}
						events={{
							onCheckedChange: (checked) => events.onToggle(site, checked)
						}}
					/>
					<button
						type="button"
						class="flex size-9 cursor-pointer items-center justify-center rounded-full text-muted-foreground hover:bg-surface hover:text-foreground"
						aria-label={`${m['sync.settings.custom.edit.label']()} ${site.name}`}
						onclick={() => events.onEdit(site)}
						data-edit-site={site.id}
					>
						<PencilIcon size={15} />
					</button>
					<button
						type="button"
						class="flex size-9 cursor-pointer items-center justify-center rounded-full text-muted-foreground hover:bg-destructive-soft hover:text-destructive"
						aria-label={m['sync.common.remove']()}
						onclick={() => events.onDelete(site)}
					>
						<Trash2Icon size={15} />
					</button>
				</li>
			{/each}
		</ul>
	{:else}
		<p class="rounded-tile bg-card p-4 text-xs text-muted-foreground">
			{m['sync.settings.custom.empty']()}
		</p>
	{/if}
</AcerolaSection>
