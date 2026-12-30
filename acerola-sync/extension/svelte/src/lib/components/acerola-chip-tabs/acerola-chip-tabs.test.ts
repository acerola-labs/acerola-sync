import { render, screen } from '@testing-library/svelte';
import { userEvent } from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import AcerolaChipTabs from './acerola-chip-tabs.svelte';

const items = [
	{ id: 'CURRENT', label: 'Assistindo', count: 12 },
	{ id: 'COMPLETED', label: 'Completo', count: 340 },
	{ id: 'PLANNING', label: 'Planejado' }
];

describe('AcerolaChipTabs', () => {
	it('mostra as contagens e a aba ativa', () => {
		render(AcerolaChipTabs, { props: { data: { items, active: 'COMPLETED' } } });

		expect(screen.getByRole('tab', { name: /Completo/ })).toHaveAttribute(
			'aria-selected',
			'true'
		);
		expect(screen.getByRole('tab', { name: /Assistindo/ })).toHaveAttribute(
			'aria-selected',
			'false'
		);
		expect(screen.getByText('340')).toBeInTheDocument();
	});

	it('troca de aba', async () => {
		const onSelect = vi.fn();
		render(AcerolaChipTabs, {
			props: { data: { items, active: 'CURRENT' }, events: { onSelect } }
		});
		await userEvent.setup().click(screen.getByRole('tab', { name: /Planejado/ }));
		expect(onSelect).toHaveBeenCalledWith('PLANNING');
	});

	it('a rolagem fica dentro da moldura, que leva a trilha e a classe extra', () => {
		render(AcerolaChipTabs, {
			props: { data: { items, active: 'CURRENT' }, ui: { class: 'mt-4' } }
		});
		const list = screen.getByRole('tablist');
		const frame = list.parentElement!;
		expect(frame).toHaveAttribute('data-chip-frame');
		expect(frame).toHaveClass('bg-surface', 'p-1', 'mt-4');
		expect(list).toHaveClass('overflow-x-auto');
		expect(list).not.toHaveClass('p-1');
	});

	it('fade só do lado que tem fichas escondidas', async () => {
		render(AcerolaChipTabs, { props: { data: { items, active: 'CURRENT' } } });
		const list = screen.getByRole('tablist');
		expect(list).toHaveAttribute('data-fade', 'none');

		Object.defineProperties(list, {
			scrollWidth: { configurable: true, value: 400 },
			clientWidth: { configurable: true, value: 200 },
			scrollLeft: { configurable: true, writable: true, value: 0 }
		});
		list.dispatchEvent(new Event('scroll'));
		await vi.waitFor(() => expect(list).toHaveAttribute('data-fade', 'end'));
		expect(list).toHaveClass('fade-x-end');

		list.scrollLeft = 100;
		list.dispatchEvent(new Event('scroll'));
		await vi.waitFor(() => expect(list).toHaveAttribute('data-fade', 'both'));

		list.scrollLeft = 200;
		list.dispatchEvent(new Event('scroll'));
		await vi.waitFor(() => expect(list).toHaveAttribute('data-fade', 'start'));
		// Changing the fade class must not wipe the sliding indicator's `relative`.
		expect(list).toHaveClass('relative');
	});

	it('seta só do lado que tem fichas escondidas, e o clique rola a faixa', async () => {
		render(AcerolaChipTabs, { props: { data: { items, active: 'CURRENT' } } });
		const list = screen.getByRole('tablist');
		const arrow = (side: string) =>
			document.querySelector<HTMLElement>(`[data-chip-arrow="${side}"]`);
		expect(arrow('start')).toBeNull();
		expect(arrow('end')).toBeNull();

		const scrollBy = vi.fn();
		Object.defineProperties(list, {
			scrollWidth: { configurable: true, value: 400 },
			clientWidth: { configurable: true, value: 200 },
			scrollLeft: { configurable: true, writable: true, value: 0 },
			scrollBy: { configurable: true, value: scrollBy }
		});
		list.dispatchEvent(new Event('scroll'));
		await vi.waitFor(() => expect(arrow('end')).toBeInTheDocument());
		expect(arrow('start')).toBeNull();
		expect(arrow('end')).toHaveAccessibleName();
		arrow('end')!.click();
		expect(scrollBy).toHaveBeenLastCalledWith({ left: 140, behavior: 'smooth' });

		list.scrollLeft = 200;
		list.dispatchEvent(new Event('scroll'));
		await vi.waitFor(() => expect(arrow('start')).toBeInTheDocument());
		expect(arrow('end')).toBeNull();
		arrow('start')!.click();
		expect(scrollBy).toHaveBeenLastCalledWith({ left: -140, behavior: 'smooth' });
	});
});
