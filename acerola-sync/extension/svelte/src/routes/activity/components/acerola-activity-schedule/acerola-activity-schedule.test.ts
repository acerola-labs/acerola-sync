import { render, screen } from '@testing-library/svelte';
import { userEvent } from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { m } from '$lib/paraglide/messages';
import AcerolaActivitySchedule from './acerola-activity-schedule.svelte';

function setup(times: string[]) {
	const events = {
		onToggle: vi.fn(),
		onRemove: vi.fn(),
		onNewTimeChange: vi.fn(),
		onAdd: vi.fn(),
		onSave: vi.fn()
	};
	render(AcerolaActivitySchedule, {
		props: { data: { enabled: true, times, newTime: '09:00' }, events }
	});
	return events;
}

describe('AcerolaActivitySchedule', () => {
	it('mostra cada horário com o par em UTC e avisa qual remover', async () => {
		const events = setup(['08:00', '20:30']);
		expect(screen.getByText('11:00 UTC')).toBeInTheDocument();
		expect(screen.getByText('23:30 UTC')).toBeInTheDocument();
		await userEvent.click(
			screen.getAllByRole('button', { name: m['sync.common.remove']() })[1]
		);
		expect(events.onRemove).toHaveBeenCalledWith('20:30');
	});

	it('liga e desliga, adiciona e salva', async () => {
		const events = setup([]);
		expect(screen.getByText(m['sync.activity.noTimes']())).toBeInTheDocument();
		await userEvent.click(screen.getByRole('switch'));
		expect(events.onToggle).toHaveBeenCalledWith(false);
		await userEvent.click(screen.getByRole('button', { name: m['sync.activity.addTime']() }));
		expect(events.onAdd).toHaveBeenCalledOnce();
		await userEvent.click(screen.getByRole('button', { name: m['sync.common.save']() }));
		expect(events.onSave).toHaveBeenCalledOnce();
	});
});
