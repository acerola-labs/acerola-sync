import { render, screen } from '@testing-library/svelte';
import { userEvent } from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { m } from '$lib/paraglide/messages';
import AcerolaSettingsProfileCard from './acerola-settings-profile-card.svelte';

const user = { id: 1, name: 'vinicius', avatarUrl: null, siteUrl: null };

describe('AcerolaSettingsProfileCard', () => {
	it('sem foto usa a inicial; sair avisa a tela', async () => {
		const onLogout = vi.fn();
		render(AcerolaSettingsProfileCard, {
			props: { data: { user, serverUrl: 'https://sync.test' }, events: { onLogout } }
		});
		expect(screen.getByText('V')).toBeInTheDocument();
		expect(screen.getByText('https://sync.test')).toBeInTheDocument();
		await userEvent.click(screen.getByRole('button', { name: m['sync.settings.logout']() }));
		expect(onLogout).toHaveBeenCalledOnce();
	});

	it('com foto mostra a foto', () => {
		const { container } = render(AcerolaSettingsProfileCard, {
			props: {
				data: { user: { ...user, avatarUrl: 'https://img.test/a.png' }, serverUrl: '' },
				events: { onLogout: vi.fn() }
			}
		});
		expect(container.querySelector('img')).toHaveAttribute('src', 'https://img.test/a.png');
		expect(screen.queryByText('V')).toBeNull();
	});
});
