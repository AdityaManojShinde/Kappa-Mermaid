import { TID } from '#lib/constants.ts';
import { expect, test } from './test';

test.describe('Error display tests', () => {
  test('should show syntax error without AI upsells in Code tab', async ({ editPage, page }) => {
    // Enter code with syntax error
    await editPage.clearEditor();
    await editPage.typeInEditor('graph TD\nA --> B -->');

    // Verify error is displayed with structured diagnostics and zero AI upsells
    await editPage.checkError('Syntax error');
    await expect(page.getByTestId(TID.errorContainer)).toContainText(/Line\s+\d+/);
    await expect(page.getByText('AI Repair')).toHaveCount(0);
  });

  test('should show syntax error for invalid JSON in Config tab', async ({ editPage, page }) => {
    // First enter valid diagram
    await editPage.clearEditor();
    await editPage.typeInEditor('graph TD\nA --> B');

    // Switch to Config tab
    await editPage.setEditorMode('Config');

    // Enter invalid JSON in config
    await editPage.clearEditor();
    await editPage.typeInEditor('{\n  "theme": "default",\n  invalid json');

    // Verify error is displayed
    await editPage.checkError('Syntax error');
    await expect(page.getByTestId(TID.errorContainer)).toContainText(/Line\s+\d+/);
  });
});
