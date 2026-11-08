import { CpuIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { ISSUES_URL, REPO_URL } from '@shared/utils/contactLinks';
import type { BackendStatus } from '../../../preload/index.d';
import { appVersion, getBridge, platformFamily } from './bridge';
import { ExternalLink } from './external-link';

const REPO = REPO_URL;
const INSTALL_GUIDES = {
  mac: `${REPO}/blob/main/docs/install/macos.md`,
  windows: `${REPO}/blob/main/docs/install/windows.md`,
  linux: `${REPO}/blob/main/docs/install/linux.md`,
} as const;
const TROUBLESHOOTING = `${REPO}/blob/main/docs/install/troubleshooting.md`;

/**
 * Release page for this exact build. Development and preview builds carry the
 * same version as the last release but different code, so they get the list.
 */
export function releaseNotesUrl(version: string, isDev: boolean): string {
  return !isDev && /^\d+\.\d+\.\d+(-beta\.\d+)?$/.test(version)
    ? `${REPO}/releases/tag/v${version}`
    : `${REPO}/releases`;
}

/** Version and channel beside the logo on the setup screen, with a link to its notes. */
export function SetupVersion() {
  const { t } = useTranslation();
  const version = appVersion();
  if (!version) return null;
  const beta = /-beta\.\d+$/.test(version);
  return (
    <span className="flex min-w-0 items-center gap-2 text-xs text-muted-foreground">
      <span className="tabular-nums" data-testid="setup-version">
        {t('app.version', { version })}
      </span>
      {beta && (
        <span className="rounded-full border border-primary/30 bg-primary/10 px-1.5 py-px text-[10px] font-medium text-primary">
          {t('update.channel_beta')}
        </span>
      )}
      <ExternalLink
        href={releaseNotesUrl(version, getBridge()?.app?.isDev ?? false)}
        variant="link"
        showIcon={false}
        className="app-no-drag h-auto px-0 text-xs text-muted-foreground hover:text-foreground"
      >
        {t('update.whats_new')}
      </ExternalLink>
    </span>
  );
}

/** Help that is there before anything goes wrong, not only after a failure. */
export function SetupHelpLinks() {
  const { t } = useTranslation();
  return (
    <nav
      aria-label={t('setup.help_label')}
      data-testid="setup-help-links"
      className="flex flex-wrap justify-center gap-1"
    >
      <ExternalLink href={INSTALL_GUIDES[platformFamily()]} variant="ghost">
        {t('setup.help_install')}
      </ExternalLink>
      <ExternalLink href={TROUBLESHOOTING} variant="ghost">
        {t('setup.help_troubleshooting')}
      </ExternalLink>
      <ExternalLink href={ISSUES_URL} variant="ghost">
        {t('setup.help_report')}
      </ExternalLink>
    </nav>
  );
}

/** Below the free-space line: voice models need room beyond the runtime. */
export const MODEL_HEADROOM_GIB = 8;

/** Which PyTorch build the install will download, shown before the multi-GB download starts. */
export function SetupHardware({ hardware }: { hardware: BackendStatus['setupHardware'] }) {
  const { t } = useTranslation();
  if (!hardware) return null;
  const { build, gpu, reason } = hardware;
  const text =
    build === 'metal'
      ? gpu
        ? t('setup.hardware_metal', { gpu })
        : t('setup.hardware_metal_unnamed')
      : build === 'cuda'
        ? gpu
          ? t('setup.hardware_cuda', { gpu })
          : t('setup.hardware_cuda_unnamed')
        : build === 'rocm'
          ? t('setup.hardware_rocm')
          : reason === 'windows_arm'
            ? t('setup.hardware_cpu_windows_arm')
            : reason === 'explicit'
              ? t('setup.hardware_cpu_explicit')
              : t('setup.hardware_cpu_no_nvidia');
  return (
    <p
      data-testid="setup-hardware"
      className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground"
    >
      <CpuIcon className="size-3.5 shrink-0" aria-hidden="true" />
      <span className="min-w-0 truncate">{text}</span>
    </p>
  );
}
