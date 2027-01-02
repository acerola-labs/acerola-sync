import { fireEvent, render, screen } from '@testing-library/svelte';
import { describe, expect, it, vi } from 'vitest';
import type { CustomSiteInput } from '$lib/api/types';
import { m } from '$lib/paraglide/messages';
import { mediaTypeLabel } from '$lib/utils/labels.util';
import AcerolaSettingsSiteForm from './acerola-settings-site-form.svelte';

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

function setup(overrides: Partial<CustomSiteInput> = {}, sampleUrl = '') {
	const onSampleUrlChange = vi.fn();
	render(AcerolaSettingsSiteForm, {
		props: {
			state: { ...draft, ...overrides },
			data: { sampleUrl },
			events: { onSampleUrlChange }
		}
	});
	return onSampleUrlChange;
}

describe('AcerolaSettingsSiteForm', () => {
	it('mostra o rascunho e avisa o endereço de exemplo', async () => {
		const onSampleUrlChange = setup();
		expect(screen.getByDisplayValue('Leitor')).toBeInTheDocument();
		expect(screen.getByRole('tab', { selected: true })).toHaveTextContent(
			mediaTypeLabel('MANGA')
		);
		await fireEvent.input(screen.getByPlaceholderText(m['sync.settings.custom.sampleUrl']()), {
			target: { value: 'https://leitor.test/a' }
		});
		expect(onSampleUrlChange).toHaveBeenCalledWith('https://leitor.test/a');
	});

	it('a prévia mostra obra e número lidos do endereço', () => {
		setup({}, 'https://leitor.test/obra/csm/cap-12');
		expect(
			screen.getByText(m['sync.settings.custom.preview.label']({ id: 'csm', progress: '12' }))
		).toHaveClass('text-success');
	});

	it('com o número na página, a prévia só promete a obra', () => {
		setup(
			{ progressSource: 'title', urlPattern: '/read/(?<id>\\d+)' },
			'https://leitor.test/read/77'
		);
		expect(
			screen.getByText(m['sync.settings.custom.preview.page']({ id: '77' }))
		).toBeInTheDocument();
	});

	it('endereço fora da regra, ou regra quebrada, avisa', () => {
		setup({ urlPattern: '(' }, 'https://leitor.test/x');
		expect(screen.getByText(m['sync.settings.custom.preview.none']())).toHaveClass(
			'text-warning'
		);
	});
});
