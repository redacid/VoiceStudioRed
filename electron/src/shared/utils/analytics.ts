// Compatibility API for shared UI components. No client, storage or event queue.
export const ANALYTICS_EXCEPTION_STAGES = [
  'renderer:uncaught',
  'renderer:rejection',
  'renderer:react-boundary',
  'renderer:task',
] as const;

export type AnalyticsExceptionStage = (typeof ANALYTICS_EXCEPTION_STAGES)[number];

export function captureException(_error: unknown, _stage: AnalyticsExceptionStage): void {}
export function capture(_event: string, _props?: Record<string, unknown>): void {}
export function capturePageview(_screen: string): void {}
export async function enableAnalytics(): Promise<void> {}
export function disableAnalytics(): void {}
