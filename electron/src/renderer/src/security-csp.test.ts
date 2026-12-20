import { describe, expect, it } from 'vitest';
import html from '../index.html?raw';

describe('renderer content security policy', () => {
  it('restricts outbound HTTPS connections to the GitHub API', () => {
    const sources = html.match(/connect-src ([^;]+)/)?.[1].split(/\s+/);
    expect(sources?.filter((s) => s.startsWith('https:'))).toEqual(['https://api.github.com']);
  });
});
