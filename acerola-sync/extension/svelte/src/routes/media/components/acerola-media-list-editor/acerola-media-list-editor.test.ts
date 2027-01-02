import { fireEvent, render, screen } from '@testing-library/svelte';
import { userEvent } from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { m } from '$lib/paraglide/messages';
import { statusLabel } from '$lib/utils/labels.util';
import { makeEntry, makeMedia } from '../../../../../tests/fixtures/media';
import AcerolaMediaListEditor from './acerola-media-list-editor.svelte';

const draft = { status: 'CURRENT', progress: 3, score: 0, changed: true } as const;

function setup(data: object = {}, ui?: { saving?: boolean }) {
	const events = {
		onStatusChange: vi.fn(),
		onProgressChange: vi.fn(),
		onScoreChange: vi.fn(),
		onSave: vi.fn(),
		onRemove: vi.fn()
	};
	render(AcerolaMediaListEditor, {
		props: { data: { media: makeMedia(), entry: makeEntry(), ...draft, ...data }, events, ui }
	});
	return events;
}

describe('AcerolaMediaListEditor', () => {
	it('avisa cada mudança do rascunho', async () => {
		const events = setup();
		await userEvent.click(screen.getByRole('tab', { name: statusLabel('PAUSED', 'ANIME') }));
		expect(events.onStatusChange).toHaveBeenCalledWith('PAUSED');
		await userEvent.click(screen.getByRole('button', { name: '+1' }));
		expect(events.onProgressChange).toHaveBeenCalledWith(4);
		await fireEvent.input(screen.getByRole('slider'), { target: { value: '70' } });
		expect(events.onScoreChange).toHaveBeenCalledWith(70);
	});

	it('salva e remove', async () => {
		const events = setup();
		await userEvent.click(screen.getByRole('button', { name: m['sync.media.save']() }));
		expect(events.onSave).toHaveBeenCalledOnce();
		await userEvent.click(screen.getByRole('button', { name: m['sync.media.remove.label']() }));
		expect(events.onRemove).toHaveBeenCalledOnce();
	});

	it('fora da lista só oferece adicionar', () => {
		setup({ entry: null });
		expect(screen.getByRole('button', { name: m['sync.media.add']() })).toBeEnabled();
		expect(screen.queryByRole('button', { name: m['sync.media.remove.label']() })).toBeNull();
	});

	it('sem mudança, ou salvando, não deixa salvar', () => {
		setup({ changed: false });
		expect(screen.getByRole('button', { name: m['sync.media.save']() })).toBeDisabled();
	});

	it('salvando, trava o botão', () => {
		setup({}, { saving: true });
		expect(screen.getByRole('button', { name: m['sync.media.save']() })).toBeDisabled();
	});

	it('mostra que falta mandar para o AniList', () => {
		setup({ entry: makeEntry({ dirty: true, lastPushError: 'timeout' }) });
		expect(screen.getByTitle('timeout')).toHaveTextContent(m['sync.card.pending']());
	});
});
