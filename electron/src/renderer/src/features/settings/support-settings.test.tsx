import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
vi.mock('@/components/bridge', () => ({
  getBridge: () => ({ files: { openExternal: vi.fn().mockResolvedValue(undefined) } }),
}));
vi.mock('react-i18next', async (importOriginal) => ({
  ...(await importOriginal<typeof import('react-i18next')>()),
  useTranslation: () => ({ t: (key: string) => key }),
}));
import { SupportSettings } from './support-settings';
afterEach(cleanup);

it('links only to the VoiceStudioRed repository — no donations, sponsors or paid plans', () => {
  render(<SupportSettings />);
  expect(screen.getByRole('link', { name: 'GitHub' })).toHaveAttribute(
    'href',
    'https://github.com/redacid/VoiceStudioRed',
  );
  expect(screen.getByRole('link', { name: 'contact.security_cta' })).toHaveAttribute(
    'href',
    'https://github.com/redacid/VoiceStudioRed/security/advisories/new',
  );
  for (const gone of ['PayPal', 'Ko-fi', 'GitHub Sponsors']) {
    expect(screen.queryByRole('link', { name: gone })).toBeNull();
  }
  expect(screen.queryByText(/supportPlans|proPage|donate\./)).toBeNull();
});
