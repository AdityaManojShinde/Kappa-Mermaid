import { defaultState, TID } from '#lib/constants.ts';
import { serializeState } from '#lib/util/serde.ts';
import { expect, test } from './test';

const isAllowedOfflineUrl = (rawUrl: string): boolean => {
  if (
    rawUrl.startsWith('data:') ||
    rawUrl.startsWith('blob:') ||
    rawUrl.startsWith('about:') ||
    rawUrl.startsWith('chrome-extension:')
  ) {
    return true;
  }
  try {
    const { hostname } = new URL(rawUrl);
    return hostname === 'localhost' || hostname === '127.0.0.1';
  } catch {
    return false;
  }
};

test.describe('Kappa offline and studio workflows', () => {
  test('makes zero outbound network requests across editor, docs, share, view, and embed', async ({
    editPage,
    page
  }) => {
    const outboundRequests: string[] = [];
    page.on('request', (request) => {
      const url = request.url();
      if (!isAllowedOfflineUrl(url)) {
        outboundRequests.push(url);
      }
    });

    await editPage.start('/edit');
    await editPage.checkTextInView('Christmas');

    const docsDrawer = await editPage.openOfflineDocs();
    await docsDrawer.getByTestId(TID.offlineDocsSearch).fill('sequence');
    await page.keyboard.press('Escape');

    await page.getByTestId(TID.previewModeUnicode).click();
    await expect(page.getByTestId(TID.asciiPreview)).toContainText('Christmas');
    await page.getByTestId(TID.previewModeAscii).click();
    await expect(page.getByTestId(TID.asciiPreview)).toContainText('Christmas');
    await page.getByTestId(TID.previewModeSvg).click();

    await page.getByRole('button', { name: 'Share' }).click();
    await page.getByRole('button', { name: 'Embed', exact: true }).click();
    await expect(
      page.getByTestId(TID.embedPreview).contentFrame().locator('#embed-container svg')
    ).toBeVisible();
    await page.keyboard.press('Escape');

    const viewHash = serializeState({
      ...defaultState,
      code: 'graph TD\n  A[View Offline]-->B'
    });
    await page.goto(`/view#${viewHash}`);
    await expect(page.locator('#view')).toContainText('View Offline');

    await page.goto('/embed#code:graph%20TD%0A%20%20A%5BEmbed%20Offline%5D--%3EB');
    await expect(page.locator('#embed-view')).toContainText('Embed Offline');

    expect(outboundRequests).toEqual([]);
  });

  test('operates 100% offline via production Service Worker including reload, sample switch, and ELK layout', async ({
    context,
    editPage,
    page
  }) => {
    const outboundRequests: string[] = [];
    page.on('request', (request) => {
      const url = request.url();
      if (!isAllowedOfflineUrl(url)) {
        outboundRequests.push(url);
      }
    });

    await editPage.start('/edit');
    await editPage.checkTextInView('Christmas');
    await editPage.waitForOfflineReady();
    await expect(page.getByTestId(TID.offlineStatusBadge)).toContainText('Offline Ready');

    await context.setOffline(true);
    try {
      await page.reload();
      await expect(page.locator('.monaco-editor')).toBeVisible();
      await editPage.checkTextInView('Christmas');
      await expect(page.getByTestId(TID.offlineStatusBadge)).toContainText('Offline Mode');

      // Switch diagram type completely offline.
      await editPage.loadSampleDiagram('Sequence');
      await editPage.checkTextInView('Hello John');

      // Switch back to Flowchart and select ELK layout offline.
      await editPage.loadSampleDiagram('Flowchart');
      await editPage.checkTextInView('Christmas');
      await page.getByTestId(TID.studioLayoutPicker).selectOption('elk');
      await expect
        .poll(() =>
          page.evaluate(() => {
            const store = JSON.parse(localStorage.getItem('codeStore') ?? '{}') as {
              mermaid?: string;
            };
            return (JSON.parse(store.mermaid ?? '{}') as { layout?: string }).layout;
          })
        )
        .toBe('elk');
      await editPage.checkTextInView('Christmas');
      await expect(page.locator('#view svg')).toBeVisible();
    } finally {
      await context.setOffline(false);
    }

    expect(outboundRequests).toEqual([]);
  });

  test('parses and renders an unrestricted >60,000-character diagram without limit errors', async ({
    editPage,
    page
  }) => {
    const pad = 'X'.repeat(240);
    const lines = ['flowchart TD'];
    for (let i = 0; i < 240; i += 1) {
      lines.push(`  N${i}["Node_${i}_${pad}"] --> N${i + 1}`);
    }
    lines.push('  N240["FINAL_NODE_60K"]');
    const largeDiagram = lines.join('\n');
    expect(largeDiagram.length).toBeGreaterThan(60_000);

    await editPage.toggleActions();
    await editPage.openFile(page.getByTestId(TID.openFileButton), 'large-60k.mmd', largeDiagram);

    await expect(page.locator('#view')).toContainText('FINAL_NODE_60K', { timeout: 25_000 });
    await expect(page.getByTestId(TID.errorContainer)).toHaveCount(0);
    await expect
      .poll(() =>
        page.evaluate(() => {
          const store = JSON.parse(localStorage.getItem('codeStore') ?? '{}') as { code?: string };
          return store.code?.length ?? 0;
        })
      )
      .toBeGreaterThan(60_000);
  });

  test('supports Kappa branding, emerald themes, StudioToolbar controls, and Theme Tuner', async ({
    editPage,
    page
  }) => {
    await expect(page).toHaveTitle(/Kappa/);
    await expect(page.getByRole('link', { name: /Kappa/ })).toContainText('Offline Mermaid Studio');

    const themePicker = page.getByTestId(TID.studioThemePicker);
    await expect(themePicker).toHaveValue('kappa');
    await expect(page.locator('html')).not.toHaveClass(/dark/);

    await editPage.toggleTheme();
    await expect(page.locator('html')).toHaveClass(/dark/);
    await expect(themePicker).toHaveValue('kappa-dark');

    await editPage.toggleTheme();
    await expect(page.locator('html')).not.toHaveClass(/dark/);
    await expect(themePicker).toHaveValue('kappa');

    await page.getByTestId(TID.studioLayoutPicker).selectOption('elk');
    await expect
      .poll(() =>
        page.evaluate(() => {
          const store = JSON.parse(localStorage.getItem('codeStore') ?? '{}') as {
            mermaid?: string;
          };
          return (JSON.parse(store.mermaid ?? '{}') as { layout?: string }).layout;
        })
      )
      .toBe('elk');

    const lookToggle = page.getByTestId(TID.studioLookToggle);
    await expect(lookToggle).toContainText('Classic');
    await lookToggle.click();
    await expect(lookToggle).toContainText('Hand-Drawn');
    await expect(page.locator('#view svg')).toBeVisible();
    await lookToggle.click();
    await expect(lookToggle).toContainText('Classic');

    await page.getByTestId(TID.themeTunerButton).click();
    const tuner = page.getByTestId(TID.themeTunerDialog);
    await expect(tuner).toBeVisible();
    await tuner.getByTestId(TID.themeTunerApplyButton).click();
    await expect(tuner).toBeHidden();
    await expect
      .poll(() =>
        page.evaluate(() => {
          const store = JSON.parse(localStorage.getItem('codeStore') ?? '{}') as {
            mermaid?: string;
          };
          const cfg = JSON.parse(store.mermaid ?? '{}') as { themeVariables?: unknown };
          return Boolean(cfg.themeVariables);
        })
      )
      .toBe(true);
  });

  test('supports WorkspaceSidebar create, rename, search, and IndexedDB persistence across reload', async ({
    editPage,
    page
  }) => {
    await page.getByTestId(TID.workspaceToggleButton).click();
    const sidebar = page.getByTestId(TID.workspaceSidebar);
    await expect(sidebar).toBeVisible();
    await expect(sidebar).toContainText('Starter Diagram');

    await sidebar.getByTestId(TID.workspaceCreateButton).click();
    await expect(sidebar).toContainText('Untitled Diagram');

    await sidebar.getByTitle('Rename').first().click();
    const renameInput = sidebar.getByLabel('Diagram title');
    await renameInput.fill('Airgap Topology');
    await renameInput.press('Enter');
    await expect(sidebar).toContainText('Airgap Topology');

    await editPage.clearEditor();
    await editPage.typeInEditor('flowchart LR\n  Vault --> AirgapNode');
    await editPage.checkTextInView('AirgapNode');

    // Wait for debounced IndexedDB persistence before reloading.
    await expect
      .poll(async () =>
        page.evaluate(
          () =>
            new Promise<boolean>((resolve) => {
              const req = indexedDB.open('kappa-workspace-v1');
              req.onerror = () => resolve(false);
              req.onsuccess = () => {
                const db = req.result;
                if (!db.objectStoreNames.contains('diagrams')) {
                  db.close();
                  resolve(false);
                  return;
                }
                const tx = db.transaction('diagrams', 'readonly');
                const getAll = tx.objectStore('diagrams').getAll();
                getAll.onerror = () => {
                  db.close();
                  resolve(false);
                };
                getAll.onsuccess = () => {
                  const items = getAll.result as { code?: string; title?: string }[];
                  db.close();
                  resolve(
                    items.some(
                      (item) =>
                        item.title === 'Airgap Topology' &&
                        Boolean(item.code?.includes('AirgapNode'))
                    )
                  );
                };
              };
            })
        )
      )
      .toBe(true);

    await page.reload();
    await page.getByTestId(TID.workspaceToggleButton).click();
    await expect(sidebar).toBeVisible();
    await expect(sidebar).toContainText('Airgap Topology');
    await expect(sidebar).toContainText('Starter Diagram');

    const search = sidebar.getByTestId(TID.workspaceSearchInput);
    await search.fill('Airgap');
    await expect(sidebar).toContainText('Diagrams (1)');
    await expect(sidebar).not.toContainText('Starter Diagram');

    await search.fill('');
    await expect(sidebar).toContainText('Diagrams (2)');

    await sidebar.getByRole('button', { name: /^Airgap Topology/ }).click();
    await editPage.checkTextInView('AirgapNode');

    await sidebar.getByRole('button', { name: 'Delete Airgap Topology' }).click();
    await expect(sidebar).not.toContainText('Airgap Topology');
  });

  test('supports Unicode/ASCII preview, OfflineDocsDrawer search & load example, and Standalone HTML export', async ({
    editPage,
    page
  }) => {
    await editPage.checkTextInView('Christmas');

    await page.getByTestId(TID.previewModeUnicode).click();
    const asciiPreview = page.getByTestId(TID.asciiPreview);
    await expect(asciiPreview).toBeVisible();
    await expect(asciiPreview).toContainText('Christmas');
    await expect(asciiPreview).toContainText(/\d+\s*×\s*\d+/);
    await expect(asciiPreview).toContainText(/[┌┐└┘│─]/);

    await page.getByTestId(TID.previewModeAscii).click();
    await expect(asciiPreview).toContainText('Christmas');
    await expect(asciiPreview).toContainText(/[+\-|]/);

    const txtDownloadPromise = page.waitForEvent('download');
    await page.getByTestId(TID.asciiDownloadButton).click();
    const txtDownload = await txtDownloadPromise;
    expect(txtDownload.suggestedFilename()).toMatch(/\.txt$/);

    await page.getByTestId(TID.previewModeSvg).click();
    await expect(page.locator('#view svg')).toBeVisible();

    const docsDrawer = await editPage.openOfflineDocs();
    await docsDrawer.getByTestId(TID.offlineDocsSearch).fill('sequence');
    await docsDrawer
      .getByRole('button', { name: /Sequence/ })
      .first()
      .click();
    await docsDrawer.getByTestId(TID.offlineDocsLoadExample).click();
    await expect(docsDrawer).toBeHidden();
    await editPage.checkTextNotInView('Christmas');
    await expect(page.locator('#view svg')).toBeVisible();

    await editPage.toggleActions();
    const { content: htmlContent, name: htmlName } = await editPage.downloadHTML();
    expect(htmlName).toMatch(/\.html$/);
    expect(htmlContent).toContain('<!DOCTYPE html>');
    expect(htmlContent).toContain('Kappa Offline Export');
    expect(htmlContent).toContain('<svg');
    expect(htmlContent).not.toMatch(/<(?:script|link)[^>]+(?:src|href)=["']https?:/i);
  });
});
