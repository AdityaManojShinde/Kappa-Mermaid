import { TID } from '#lib/constants.ts';
import { expect, test } from './test';

test.describe('Test themes', () => {
  test.describe('Test color scheme preference', () => {
    test('should respect prefers-color-scheme light', async ({ page, editPage }) => {
      // Test light mode
      await page.emulateMedia({ colorScheme: 'light' });
      await editPage.start();
      await editPage.checkTheme('light');
      await expect(page.locator('html')).not.toHaveClass(/dark/);
      await expect(page.getByTestId(TID.studioThemePicker)).toHaveValue('kappa');
    });

    test('should respect prefers-color-scheme dark', async ({ page, editPage }) => {
      // Test dark mode
      await page.emulateMedia({ colorScheme: 'dark' });
      await editPage.start();
      await editPage.checkTheme('dark');
      await expect(page.locator('html')).toHaveClass(/dark/);
      await expect(page.getByTestId(TID.studioThemePicker)).toHaveValue('kappa-dark');
    });

    test('should change themes when clicked', async ({ editPage, page }) => {
      await editPage.toggleTheme();
      await editPage.checkTheme('dark');
      await expect(page.locator('html')).toHaveClass(/dark/);
      await expect(page.getByTestId(TID.studioThemePicker)).toHaveValue('kappa-dark');
      await editPage.toggleTheme();
      await editPage.checkTheme('light');
      await expect(page.locator('html')).not.toHaveClass(/dark/);
      await expect(page.getByTestId(TID.studioThemePicker)).toHaveValue('kappa');
    });
  });
});
