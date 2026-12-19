import { TID } from '#lib/constants.ts';
import { readFileSync } from 'node:fs';
import { expect, test } from './test';

test.describe('Check actions', () => {
  test.beforeEach(async ({ editPage }) => {
    await editPage.toggleActions();
  });

  test('should download the diagram code as an mmd file', async ({ editPage }) => {
    const { content, name } = await editPage.downloadMMD();
    expect(name).toMatch(/^mermaid-diagram-.*\.mmd$/);
    expect(content).toContain('flowchart TD');
    expect(content).toContain('A[Christmas] -->|Get money| B(Go shopping)');
  });

  test('should open a local mmd file into the editor', async ({ editPage, page }) => {
    await editPage.openFile(
      page.getByTestId(TID.openFileButton),
      'opened.mmd',
      'graph LR\n  Opened --> FromFile'
    );
    await editPage.checkInEditor('FromFile');
    await editPage.checkTextInView('FromFile');
  });

  test('should download png and svg', async ({ editPage }) => {
    const firstPngSize = await editPage.checkAndDownloadPNG(20_000);
    const flowchart = await editPage.downloadSVG();
    expect(flowchart).toContain('Christmas');
    expect(flowchart).not.toContain('fa:fa-car');

    // Verify downloaded file is different for different diagrams
    await editPage.toggleSampleDiagrams();
    await editPage.loadSampleDiagram('Entity Relationship');

    const secondPngSize = await editPage.checkAndDownloadPNG(20_000);
    const erDiagram = await editPage.downloadSVG();
    expect(erDiagram).toContain('CUSTOMER');

    // Verify files are actually different
    expect(firstPngSize).not.toBe(secondPngSize);
    expect(erDiagram).not.toContain('Christmas');
  });

  test('should export standalone HTML, Markdown, and transparent SVG', async ({
    editPage,
    page
  }) => {
    await editPage.checkTextInView('Christmas');

    const { content: htmlContent, name: htmlName } = await editPage.downloadHTML();
    expect(htmlName).toMatch(/\.html$/);
    expect(htmlContent).toContain('<!DOCTYPE html>');
    expect(htmlContent).toContain('Kappa Offline Export');
    expect(htmlContent).toContain('<svg');
    expect(htmlContent).not.toMatch(/<(?:script|link)[^>]+(?:src|href)=["']https?:/i);

    const mdDownloadPromise = page.waitForEvent('download');
    await page.getByTestId(TID.downloadMarkdown).click();
    const mdDownload = await mdDownloadPromise;
    expect(mdDownload.suggestedFilename()).toMatch(/\.md$/);
    const mdContent = readFileSync(await mdDownload.path(), 'utf8');
    expect(mdContent).toContain('```mermaid');
    expect(mdContent).toContain('flowchart TD');

    await page.getByTestId(TID.pngTransparentToggle).click();
    const svgDownloadPromise = page.waitForEvent('download');
    await page.getByTestId(TID.downloadSVG).click();
    const svgDownload = await svgDownloadPromise;
    const svgSource = readFileSync(await svgDownload.path(), 'utf8');
    expect(svgSource).toContain('background-color: transparent');
    await expect(page.getByTestId(TID.printDiagramButton)).toBeVisible();
  });
});
