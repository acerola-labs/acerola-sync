<script module lang="ts">
	import type { CustomSiteInput } from '$lib/api/types';

	export type AcerolaSettingsSiteFormProps = {
		/** The draft being edited: the fields write straight to it. */
		state: CustomSiteInput;
		data: {
			/** Address used only to preview the rule; it is not saved. */
			sampleUrl: string;
		};
		events: { onSampleUrlChange: (url: string) => void };
	};

	/** Look of a field in the site dialog (also used by the advanced half). */
	export const field =
		'h-11 w-full rounded-inner bg-surface px-4 text-sm font-medium text-foreground outline-none placeholder:text-muted-foreground focus:ring-2 focus:ring-ring';
</script>

<script lang="ts">
	import type { MediaType } from '$lib/api/types';
	import AcerolaChipTabs from '$lib/components/acerola-chip-tabs/acerola-chip-tabs.svelte';
	import { m } from '$lib/paraglide/messages';
	import { createCustomAdapter, readsProgressFromPage } from '$lib/tracking/sites/custom';
	import { mediaTypeLabel } from '$lib/utils/labels.util';

	let { state: draft = $bindable(), data, events }: AcerolaSettingsSiteFormProps = $props();

	const fromPage = $derived(readsProgressFromPage(draft));

	/** Preview of what the regex pulls from the sample URL, before saving. */
	const preview = $derived.by(() => {
		if (!data.sampleUrl.trim() || !draft.urlPattern.trim()) return null;
		try {
			const url = new URL(data.sampleUrl);
			const key = createCustomAdapter({ ...draft, id: 'preview' }).pageKey(url);
			if (!key) return { ok: false, text: m['sync.settings.custom.preview.none']() };
			if (fromPage) {
				const id = new RegExp(draft.urlPattern).exec(url.href)?.groups?.id ?? '';
				return { ok: true, text: m['sync.settings.custom.preview.page']({ id }) };
			}
			const [id, progress] = key.split('/');
			return { ok: true, text: m['sync.settings.custom.preview.label']({ id, progress }) };
		} catch {
			return { ok: false, text: m['sync.settings.custom.preview.none']() };
		}
	});
</script>

<div class="flex flex-col gap-2.5">
	<div class="flex gap-2">
		<input
			class="{field} flex-1"
			placeholder={m['sync.settings.custom.name']()}
			bind:value={draft.name}
		/>
		<AcerolaChipTabs
			data={{
				items: [
					{ id: 'MANGA', label: mediaTypeLabel('MANGA') },
					{ id: 'ANIME', label: mediaTypeLabel('ANIME') }
				],
				active: draft.mediaType
			}}
			events={{ onSelect: (id) => (draft.mediaType = id as MediaType) }}
			ui={{ size: 'sm', class: 'flex-none self-center' }}
		/>
	</div>
	<input
		class="{field} font-mono text-xs"
		placeholder="https://leitor.exemplo.com/*"
		bind:value={draft.matchPattern}
	/>
	<input
		class="{field} font-mono text-xs"
		placeholder={fromPage
			? '/read/(?<id>\\d+)/\\d+'
			: '/obra/(?<id>[^/]+)/cap-(?<progress>\\d+)'}
		bind:value={draft.urlPattern}
	/>
	<input
		class="{field} font-mono text-xs"
		placeholder={m['sync.settings.custom.title.selector']()}
		bind:value={draft.titleSelector}
	/>
	<input
		class="{field} font-mono text-xs"
		placeholder={`${m['sync.settings.custom.searchUrl']()} · https://site.com/busca?q={title}`}
		aria-label={m['sync.settings.custom.searchUrl']()}
		bind:value={draft.searchUrl}
	/>
	<input
		class="{field} font-mono text-xs"
		placeholder={m['sync.settings.custom.sampleUrl']()}
		bind:value={() => data.sampleUrl, (url) => events.onSampleUrlChange(url)}
	/>
	{#if preview}
		<p
			class="rounded-inner px-4 py-2.5 text-xs font-bold {preview.ok
				? 'bg-success-soft text-success'
				: 'bg-warning-soft text-warning'}"
		>
			{preview.text}
		</p>
	{/if}
</div>
