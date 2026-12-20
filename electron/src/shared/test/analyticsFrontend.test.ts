import { expect, it, vi } from 'vitest';
import * as analytics from '../utils/analytics';

it('keeps the legacy event API offline even after an enable request', async () => {
  const request = vi.fn();
  vi.stubGlobal('fetch', request);
  try {
    await analytics.enableAnalytics();
    analytics.capture('screen_viewed');
    analytics.capturePageview('home');
    analytics.captureException(new Error('test'), 'renderer:task');
    analytics.disableAnalytics();
    expect(request).not.toHaveBeenCalled();
  } finally {
    vi.unstubAllGlobals();
  }
});
