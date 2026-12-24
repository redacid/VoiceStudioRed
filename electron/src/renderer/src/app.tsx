import { NativeDictationSync } from '@/hooks/use-native-dictation';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { GenerationProvider } from '@/hooks/use-generate';
import { QueryClientProvider } from '@tanstack/react-query';
import { RouterProvider } from '@tanstack/react-router';
import { Toaster } from '@/components/ui/sonner';
import { TooltipProvider } from '@/components/ui/tooltip';
import { queryClient } from '@/lib/query';
import { router } from './router';
import { ErrorBoundary } from '@/components/error-boundary';
import { toast } from 'sonner';
import { AnalyticsConsentBanner, AnalyticsRuntime } from '@/components/analytics-consent';
import { GpuOfferBanner } from '@/components/gpu-offer';
import { CloudSyncRuntime } from '@/features/account/cloud-sync-runtime';
import { getBridge } from '@/components/bridge';
import { FirstSoundHandoff } from '@/components/first-sound-handoff';
import { stepAppearanceScale } from '@/hooks/use-appearance';
import { recordRouteBreadcrumb } from '@/lib/report-breadcrumb';
import { ModelInstallSync } from '@/hooks/use-model-install-sync';
import { InterruptedRenderNotice } from '@/features/longform/interrupted-render-notice';
import { RealtimeEventSync } from '@/hooks/use-realtime-events';
import { GenerateBudgetSync } from '@/hooks/use-generate-budget-sync';
import { runRendererTask } from '@/lib/global-error-recovery';
import { WebAuthGate } from '@/components/web-auth-gate';
import { ModelLicenceGate } from '@/features/settings/model-licence-acceptance';

const notifiedUpdates = new Set<string>();

function UpdateNotifier() {
  const { t } = useTranslation();
  useEffect(() => {
    const updates = getBridge()?.updates;
    if (!updates) return;
    return updates.onState((state) => {
      if (
        (state.status !== 'available' && state.status !== 'downloaded') ||
        !state.availableVersion ||
        notifiedUpdates.has(state.availableVersion)
      )
        return;
      notifiedUpdates.add(state.availableVersion);
      toast.info(t('update.toast_available', { version: state.availableVersion }), {
        action: {
          label: t('common.open'),
          onClick: () =>
            runRendererTask('Navigate to updates', () =>
              router.navigate({ to: '/settings/updates' }),
            ),
        },
      });
    });
  }, [t]);
  return null;
}

export function App() {
  const { t } = useTranslation();
  useEffect(() => {
    const record = () => recordRouteBreadcrumb();
    record();
    window.addEventListener('hashchange', record);
    return () => window.removeEventListener('hashchange', record);
  }, []);
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey) || event.altKey) return;
      const direction =
        event.key === '0' || event.code === 'Digit0' || event.code === 'Numpad0'
          ? 0
          : event.key === '-' || event.code === 'Minus' || event.code === 'NumpadSubtract'
            ? -1
            : event.key === '+' || event.code === 'Equal' || event.code === 'NumpadAdd'
              ? 1
              : null;
      if (direction === null) return;
      event.preventDefault();
      event.stopPropagation();
      stepAppearanceScale(direction);
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, []);
  useEffect(() => {
    void window.voicestudio?.capture
      ?.labels({
        // Tray-only keys: borrowed strings read wrong out of context (the
        // crash report's "Exit" status became the Quit command).
        show: t('tray.open', { app: t('app.name') }),
        start: t('tray.start_dictation'),
        stop: t('tray.stop_dictation'),
        settings: t('tray.settings'),
        exit: t('tray.quit'),
      })
      .catch(() => {});
  }, [t]);
  useEffect(() => {
    const app = getBridge()?.app;
    if (!app) return;
    return app.onNavigate((path) => {
      if (path === '/settings')
        runRendererTask('Native navigation to settings', () =>
          router.navigate({ to: '/settings' }),
        );
    });
  }, []);
  useEffect(() => {
    // Main asks this question natively at quit time; hand it the current language.
    void getBridge()
      ?.app.setQuitGuardLabels?.({
        title: t('app.name'),
        message: t('backend.quit_running_message'),
        detail: t('backend.quit_running_detail'),
        quit: t('backend.quit_anyway'),
        keep: t('backend.keep_working'),
      })
      .catch(() => {});
  }, [t]);
  useEffect(() => {
    // A file transcription this window started before it reloaded is still
    // running (or finished) in the backend: collect its result, now or when the
    // window connects to the backend holding it.
    let closed = false;
    let stopWatching: (() => void) | undefined;
    runRendererTask('Resume transcription', async () => {
      const { hasPendingTranscription, resumeTranscription, watchPendingTranscriptions } =
        await import('@/features/transcriptions/transcription-job');
      if (closed) return;
      stopWatching = watchPendingTranscriptions();
      if (hasPendingTranscription()) await resumeTranscription();
    });
    return () => {
      closed = true;
      stopWatching?.();
    };
  }, []);
  useEffect(() => {
    const app = getBridge()?.app;
    if (!app?.onPersistenceFlush) return;
    return app.onPersistenceFlush(async () => {
      const [{ flushLongformSessionPersistence }, { projectLibrary }] = await Promise.all([
        import('@/features/longform/longform-session'),
        import('@/features/longform/project-library'),
      ]);
      flushLongformSessionPersistence();
      await projectLibrary.flush();
    });
  }, []);
  return (
    <QueryClientProvider client={queryClient}>
      <ErrorBoundary>
        <WebAuthGate>
          <NativeDictationSync />
          <ModelInstallSync />
          <InterruptedRenderNotice />
          <RealtimeEventSync />
          <GenerateBudgetSync />
          <UpdateNotifier />
          <AnalyticsRuntime />
          <CloudSyncRuntime />
          <AnalyticsConsentBanner />
          <GpuOfferBanner />
          <GenerationProvider>
            <FirstSoundHandoff />
            <TooltipProvider>
              <RouterProvider router={router} />
              <ModelLicenceGate />
              <Toaster richColors position="bottom-right" />
            </TooltipProvider>
          </GenerationProvider>
        </WebAuthGate>
      </ErrorBoundary>
    </QueryClientProvider>
  );
}
