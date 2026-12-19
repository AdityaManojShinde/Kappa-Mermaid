import { TID } from '#lib/constants.ts';
import { expect, test } from './test';

test.describe('Main menu', () => {
  test('should open a local mmd file into the editor', async ({ editPage, page }) => {
    await editPage.openMainMenu();
    await editPage.openFile(
      page.getByTestId(TID.menuOpenFile),
      'menu.mmd',
      'graph LR\n  Menu --> OpenedViaMenu'
    );
    await editPage.checkInEditor('OpenedViaMenu');
    await editPage.checkTextInView('OpenedViaMenu');
  });

  test('should offer air-gapped menu items with Offline Syntax Reference and About Kappa', async ({
    editPage,
    page
  }) => {
    await editPage.openMainMenu();
    await expect(
      page.locator(
        'a[href*="mermaid.js.org"], a[href*="mermaid.ai"], a[href*="discord"], a[href*="github.com"]'
      )
    ).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Save to Disk' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Print / PDF' })).toBeVisible();

    await page.getByRole('button', { name: 'Offline Syntax Reference' }).click();
    const docsDrawer = page.getByTestId(TID.offlineDocsDrawer);
    await expect(docsDrawer).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(docsDrawer).toBeHidden();

    await editPage.openMainMenu();
    await page.getByRole('button', { name: 'About Kappa' }).click();
    const aboutDialog = page.getByRole('dialog', { name: 'Kappa — Offline Mermaid Studio' });
    await expect(aboutDialog).toContainText('Kappa — Offline Mermaid Studio');
    await expect(aboutDialog).toContainText('MIT Open Source');
    await expect(aboutDialog).toContainText('100% Offline');
  });
});
