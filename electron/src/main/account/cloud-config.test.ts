import { expect, it, vi } from 'vitest';
import {
  cloudAccountsAvailable,
  cloudOrigins,
  dashboardLinks,
  resolveCloudEnvironment,
} from './cloud-config';

it('packaged builds are locked to production whatever the env var says', () => {
  expect(resolveCloudEnvironment({ packaged: true, requested: 'local' }).name).toBe('prod');
});

it('developer builds honour VOICESTUDIO_CLOUD_ENV and default to dev', () => {
  expect(resolveCloudEnvironment({ packaged: false, requested: 'local' }).issuer).toBe(
    'http://localhost:8092',
  );
  expect(resolveCloudEnvironment({ packaged: false }).name).toBe('dev');
  expect(resolveCloudEnvironment({ packaged: false, requested: 'bogus' }).name).toBe('dev');
});

// VoiceStudioRed (FORK.md): upstream's VoiceStudio Cloud is not used.
it('offers cloud accounts in no build, packaged or developer', () => {
  vi.stubGlobal('__CLOUD_ACCOUNTS__', true);
  vi.stubGlobal('__CLOUD_CLIENT_ID__', 'client');
  try {
    expect(cloudAccountsAvailable(true)).toBe(false);
    expect(cloudAccountsAvailable(false)).toBe(false);
  } finally {
    vi.unstubAllGlobals();
  }
});

it('names no upstream host in any remote environment', () => {
  for (const name of ['prod', 'dev']) {
    const env = resolveCloudEnvironment({ packaged: name === 'prod', requested: name });
    for (const origin of [...cloudOrigins(env), new URL(env.dashboard).origin]) {
      expect(new URL(origin).hostname.endsWith('.invalid')).toBe(true);
    }
    expect(env.clientId).toBe('');
    expect(dashboardLinks(env).plan.startsWith(env.dashboard)).toBe(true);
  }
});
