import { chromium } from 'playwright';
import assert from 'node:assert/strict';
const browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL || 'msedge', headless: true });
const page = await browser.newPage({ viewport: { width: 1100, height: 760 } });
try {
  await page.goto((process.env.VOICESTUDIO_UI_URL || 'http://localhost:3912') + '/#/settings/appearance');
  await page.getByRole('link', { name: 'Support', exact: true }).click();
  // VoiceStudioRed: Support lists contact channels only, no donations or sponsors (FORK.md).
  await page.getByRole('heading', { level: 1, name: 'Ways to get in touch', exact: true }).waitFor();
  assert.equal(
    await page.getByRole('link', { name: 'Report privately', exact: true }).getAttribute('href'),
    'https://github.com/redacid/VoiceStudioRed/security/advisories/new',
  );
  assert.equal(await page.getByRole('link', { name: 'Open GitHub Issues', exact: true }).count(), 1);
  for (const name of ['PayPal', 'GitHub Sponsors']) {
    assert.equal(await page.getByRole('link', { name, exact: true }).count(), 0, `${name} must not be offered`);
  }
  console.log(
    'Support navigation and contact destinations passed; no donation links; no external page opened.',
  );
} finally {
  await browser.close();
}
