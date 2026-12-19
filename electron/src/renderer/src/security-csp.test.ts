import { describe, expect, it } from 'vitest';
import html from '../index.html?raw';

describe('renderer content security policy', () => {
  // Fork (see FORK.md): analytics removed, so no PostHog origin may be reachable.
  it('allows no PostHog endpoint', () => {
    expect(html).not.toContain('posthog');
  });
});
