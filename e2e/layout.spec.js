import { expect, test } from '@playwright/test';
import { shot } from './fixtures.js';

async function links(page) {
  await page.goto('/planner');
  return page.locator('aside nav a, [role=dialog] nav a').evaluateAll((els) => [...new Set(els.map((e) => e.getAttribute('href')))]);
}
for (const [name, viewport] of [['mobile', { width: 375, height: 780 }], ['tablet', { width: 768, height: 1024 }], ['desktop', { width: 1280, height: 850 }]]) {
  test(`every section renders without overflow or errors on ${name}`, async ({ page }) => {
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    const paths = await links(page);
    await page.setViewportSize(viewport);
    for (const path of [...paths, '/settings']) {
      await page.goto(path);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      // Still loading? A chart's tooltip has the same role but is not a loading state.
      await expect(page.locator('main [role=status]:not(.recharts-default-tooltip)')).toHaveCount(0);
      await expect(page.getByRole('alert')).toHaveCount(0);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(overflow, `${path} scrolls sideways`).toBeLessThanOrEqual(0);
      await shot(page, `${name}${path.replaceAll('/', '-')}`);
    }
    expect(errors).toEqual([]);
  });
}
test('mobile navigation opens the drawer and the bottom bar works', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 780 });
  await page.goto('/planner');
  await page.getByRole('button', { name: 'Open menu' }).click();
  await page.getByRole('dialog').getByRole('link', { name: 'Calendar' }).click();
  await expect(page.getByRole('heading', { name: 'Calendar', level: 1 })).toBeVisible();
  await expect(page.getByRole('dialog')).toBeHidden();
  await page.getByRole('navigation', { name: 'Quick navigation' }).getByRole('link', { name: 'Planner' }).click();
  await expect(page).toHaveURL(/planner/);
});
