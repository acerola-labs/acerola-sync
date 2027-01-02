import { render, screen } from '@testing-library/svelte';
import { userEvent } from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { m } from '$lib/paraglide/messages';
import type { CustomSiteInput } from '$lib/api/types';
import type { SiteTestResult } from '$lib/services/site-test.service';
import AcerolaSettingsSiteAdvanced from './acerola-settings-site-advanced.svelte';

const draft: CustomSiteInput = {
	name: 'Leitor',
	mediaType: 'MANGA',
	matchPattern: 'https://leitor.test/*',
	urlPattern: '/obra/(?<id>[^/]+)/cap-(?<progress>\\d+)',
	titleSelector: '',
	enabled: true,
	searchUrl: '',
	progressSource: 'url',
	progressSelector: '',
	progressPattern: ''
};

function setup(
	overrides: Partial<CustomSiteInput> = {},
	testResult: SiteTestResult | null = null,
	testing = false
) {
	const events = { onSourceChange: vi.fn(), onTest: vi.fn(), onUseSuggestion: vi.fn() };
	render(AcerolaSettingsSiteAdvanced, {
		props: { state: { ...draft, ...overrides }, data: { testResult }, events, ui: { testing } }
	});
	return events;
}
const testButton = () => screen.getByRole('button', { name: m['sync.settings.custom.test.tab']() });

describe('AcerolaSettingsSiteAdvanced', () => {
	it('os campos do número aparecem conforme a fonte', () => {
		setup({ progressSource: 'selector' });
		expect(
			screen.getByPlaceholderText(m['sync.settings.custom.progress.selector']())
		).toBeInTheDocument();
		expect(
			screen.getByPlaceholderText(m['sync.settings.custom.progress.pattern']())
		).toBeInTheDocument();
	});

	it('com o número no endereço não há campo extra; trocar a fonte avisa', async () => {
		const events = setup();
		expect(screen.queryByRole('textbox')).toBeNull();
		await userEvent.click(
			screen.getByRole('tab', { name: m['sync.settings.custom.source.title']() })
		);
		expect(events.onSourceChange).toHaveBeenCalledOnce();
	});

	it('só testa com a regra preenchida', async () => {
		const events = setup();
		await userEvent.click(testButton());
		expect(events.onTest).toHaveBeenCalledOnce();
	});

	it('sem regra o botão trava', () => {
		setup({ urlPattern: ' ' });
		expect(testButton()).toBeDisabled();
	});

	it('testando, o botão trava', () => {
		setup({}, null, true);
		expect(testButton()).toBeDisabled();
	});

	it('oferece a sugestão quando achou o número em outro lugar', async () => {
		const suggestion = {
			source: 'title' as const,
			selector: null,
			pattern: 'Cap (\\d+)',
			text: 'Cap 30',
			progress: 30
		};
		const events = setup({}, {
			status: 'ok',
			url: 'https://leitor.test/x',
			id: 'x',
			progress: null,
			suggestion
		} as SiteTestResult);
		expect(screen.getByText(m['sync.settings.custom.test.noProgress']())).toBeInTheDocument();
		await userEvent.click(
			screen.getByRole('button', { name: m['sync.settings.custom.suggestion.use']() })
		);
		expect(events.onUseSuggestion).toHaveBeenCalledWith(suggestion);
	});
});
