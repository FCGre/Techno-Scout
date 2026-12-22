import { expect, test } from '@playwright/test';

test.describe('DidebanTech smoke flows', () => {
  test('loads homepage, filters by category, searches, and opens/closes reader', async ({ page }) => {
    await page.goto('/');

    // Main heading visible
    await expect(page.getByRole('heading', { name: 'دیده‌بان فناوری' })).toBeVisible();

    // Wait for initial news articles to render
    const leadBtn = page.getByRole('button', { name: 'مطالعه کامل' }).first();
    await expect(leadBtn).toBeVisible({ timeout: 10_000 });

    // Open ArticleReader and close with Escape
    await leadBtn.click();
    const readerDialog = page.getByRole('dialog');
    await expect(readerDialog).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(readerDialog).toBeHidden();

    // Filter by category tab
    const aiTab = page.getByRole('tab', { name: 'هوش مصنوعی' });
    await aiTab.click();
    await expect(aiTab).toHaveAttribute('aria-selected', 'true');

    // Search input interaction
    const search = page.getByRole('searchbox', { name: 'جست‌وجو در اخبار' });
    await search.fill('هوش');
    await expect(search).toHaveValue('هوش');
  });

  test('navigates to sources management view and displays add-source toggle', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'منابع فارسی' }).first().click();
    await expect(page.getByRole('button', { name: 'افزودن منبع' })).toBeVisible({ timeout: 10_000 });
  });
});
