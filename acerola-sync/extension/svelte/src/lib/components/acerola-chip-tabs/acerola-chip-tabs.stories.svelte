<script lang="ts" module>
	import { defineMeta } from '@storybook/svelte-vite';
	import AcerolaChipTabs from './acerola-chip-tabs.svelte';

	const { Story } = defineMeta({
		title: 'Sync/AcerolaChipTabs',
		component: AcerolaChipTabs,
		tags: ['autodocs']
	});

	const items = [
		{ id: 'CURRENT', label: 'Assistindo', count: 12 },
		{ id: 'COMPLETED', label: 'Completo', count: 340 },
		{ id: 'PLANNING', label: 'Planejado', count: 48 },
		{ id: 'PAUSED', label: 'Pausado', count: 3 }
	];
	const allItems = [
		...items,
		{ id: 'DROPPED', label: 'Largado', count: 12 },
		{ id: 'REPEATING', label: 'Revendo', count: 0 }
	];
</script>

<Story name="Default" asChild>
	<AcerolaChipTabs data={{ items, active: 'CURRENT' }} />
</Story>

<Story name="Com rolagem" asChild>
	<div class="w-96">
		<AcerolaChipTabs data={{ items: allItems, active: 'CURRENT' }} />
	</div>
</Story>

<Story name="Pequeno" asChild>
	<AcerolaChipTabs data={{ items: items.slice(0, 2), active: 'COMPLETED' }} ui={{ size: 'sm' }} />
</Story>
