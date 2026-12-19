import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, expect, it, vi } from 'vitest';
const mock = vi.hoisted(() => ({
  listener: null as ((key: string) => void) | null,
  unsubscribe: vi.fn(),
}));
vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }));
vi.mock('@/components/dictation-demo', () => ({ DictationDemo: () => null }));
vi.mock('@/hooks/use-native-dictation', () => ({
  dictationPreferencesKey: ['prefs'],
  nativeShortcutKey: ['native-shortcut'],
  useDictationPreferences: () => ({ data: { enabled: true, mode: 'hold' } }),
}));
import { ShortcutSettings, shortcutErrorDetail } from './shortcut-settings';
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});
it('verifies only the current registered shortcut and removes its listener on departure', async () => {
  Object.defineProperty(window, 'voicestudio', {
    configurable: true,
    value: {
      capture: {
        getShortcut: () => Promise.resolve({ accelerator: 'Ctrl+Shift+Space', active: true }),
        onShortcutPressed: (listener: (key: string) => void) => {
          mock.listener = listener;
          return mock.unsubscribe;
        },
      },
    },
  });
  const client = new QueryClient();
  const view = render(
    <QueryClientProvider client={client}>
      <ShortcutSettings />
    </QueryClientProvider>,
  );
  await screen.findByText('demo.dictation_status_pending');
  act(() => mock.listener?.('Ctrl+Alt+Space'));
  expect(screen.queryByText('demo.dictation_status_ok')).not.toBeInTheDocument();
  act(() => mock.listener?.('Ctrl+Shift+Space'));
  await screen.findByText('demo.dictation_status_ok');
  act(() =>
    client.setQueryData(['native-shortcut'], { accelerator: 'Ctrl+Alt+Space', active: true }),
  );
  await screen.findByText('demo.dictation_status_pending');
  act(() =>
    client.setQueryData(['native-shortcut'], { accelerator: 'Ctrl+Shift+Space', active: false }),
  );
  await screen.findByText('demo.dictation_status_warn');
  view.unmount();
  expect(mock.unsubscribe).toHaveBeenCalledTimes(1);
  Reflect.deleteProperty(window, 'voicestudio');
});

it('strips the IPC wrapper so the main-process reason is readable', () => {
  expect(
    shortcutErrorDetail(
      new Error(
        'Error invoking remote method \'capture:setShortcut\': Error: Native desktop helper not found at /x. Build it with "make native".',
      ),
    ),
  ).toBe('Native desktop helper not found at /x. Build it with "make native".');
  expect(shortcutErrorDetail('Error: Native output helper exited')).toBe(
    'Native output helper exited',
  );
  expect(shortcutErrorDetail(undefined)).toBeNull();
});

it('shows why the shortcut failed, from startup state and from a rejected save', async () => {
  const missing = 'Native desktop helper not found at /x. Build it with "make native".';
  Object.defineProperty(window, 'voicestudio', {
    configurable: true,
    value: {
      capture: {
        getShortcut: () =>
          Promise.resolve({
            accelerator: 'CmdOrCtrl+Shift+Space',
            active: false,
            error: 'Error: ' + missing,
          }),
        setShortcut: () =>
          Promise.reject(
            new Error(
              "Error invoking remote method 'capture:setShortcut': Error: Native output helper exited",
            ),
          ),
        onShortcutPressed: () => () => {},
      },
    },
  });
  render(
    <QueryClientProvider client={new QueryClient()}>
      <ShortcutSettings />
    </QueryClientProvider>,
  );
  await screen.findByText(missing);
  fireEvent.click(screen.getByText('common.retry'));
  await screen.findByText('Native output helper exited');
  Reflect.deleteProperty(window, 'voicestudio');
});
