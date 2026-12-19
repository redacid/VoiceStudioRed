/**
 * VoiceStudioRed Cloud endpoints (vssaas docs/specs/desktop-account-client.md). One block per
 * environment. Sign-in is Zitadel on its own host (vssaas ADR 0093); the app discovers the
 * endpoints from `${issuer}/.well-known/openid-configuration`.
 */
export type CloudEnvName = 'prod' | 'dev' | 'local';

export interface CloudEnvironment {
  name: CloudEnvName;
  issuer: string;
  accountApi: string;
  syncApi: string;
  /** The web dashboard: the browser lands here after sign-in, and the account screen links to it. */
  dashboard: string;
  signedInPage: string;
  clientId: string;
}

const ENVIRONMENTS: Record<
  CloudEnvName,
  Omit<CloudEnvironment, 'name' | 'clientId' | 'signedInPage'> & { clientId: () => string }
> = {
  // VoiceStudioRed: upstream's VoiceStudioRed Cloud is not used. `.invalid` never
  // resolves, and cloudAccountsAvailable() is always false, so nothing connects.
  prod: {
    issuer: 'https://id.cloud-disabled.invalid',
    accountApi: 'https://api.cloud-disabled.invalid/v1/account',
    syncApi: 'https://api.cloud-disabled.invalid/v1/sync',
    dashboard: 'https://app.cloud-disabled.invalid',
    clientId: () => '',
  },
  dev: {
    issuer: 'https://id.cloud-disabled.invalid',
    accountApi: 'https://api.cloud-disabled.invalid/v1/account',
    syncApi: 'https://api.cloud-disabled.invalid/v1/sync',
    dashboard: 'https://app.cloud-disabled.invalid',
    clientId: () => '',
  },
  local: {
    issuer: 'http://localhost:8092',
    accountApi: 'http://127.0.0.1:8080/v1/account',
    syncApi: 'http://127.0.0.1:8090/v1/sync',
    dashboard: 'http://127.0.0.1:3000',
    // Every local stack registers its own client (vssaas `idctl app -public`): set
    // VOICESTUDIO_CLOUD_CLIENT_ID to it.
    clientId: () => '',
  },
};

export function resolveCloudEnvironment(opts: {
  packaged: boolean;
  requested?: string;
  /** VOICESTUDIO_CLOUD_CLIENT_ID; honoured in developer builds only. */
  clientId?: string;
}): CloudEnvironment {
  const requested = opts.requested as CloudEnvName | undefined;
  const name: CloudEnvName = opts.packaged
    ? 'prod'
    : requested && Object.hasOwn(ENVIRONMENTS, requested)
      ? requested
      : 'dev';
  const { clientId, ...endpoints } = ENVIRONMENTS[name];
  const override = opts.packaged ? '' : (opts.clientId?.trim() ?? '');
  return {
    name,
    ...endpoints,
    signedInPage: `${endpoints.dashboard}/desktop-signed-in`,
    clientId: override || clientId(),
  };
}

/** Sync origins join in S1; S0 talks only to the issuer and the account API. */
export function cloudOrigins(env: CloudEnvironment): Set<string> {
  return new Set([new URL(env.issuer).origin, new URL(env.accountApi).origin]);
}

/** The dashboard pages the account screen opens in the browser. */
export function dashboardLinks(env: CloudEnvironment): { profile: string; plan: string } {
  return {
    profile: `${env.dashboard}/settings/profile`,
    plan: `${env.dashboard}/settings/plan`,
  };
}

/**
 * On in developer builds; packaged builds need VOICESTUDIO_CLOUD_ACCOUNTS=1 and the production
 * client ID (VOICESTUDIO_CLOUD_CLIENT_ID) at build time, so releases ship it dark until the
 * vssaas production API launches.
 */
export function cloudAccountsAvailable(_packaged: boolean): boolean {
  // VoiceStudioRed: cloud accounts and settings sync are removed (FORK.md).
  return false;
}
