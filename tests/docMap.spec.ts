import { expect, test } from './test';

test.describe('Offline syntax docs drawer tests', () => {
  test.beforeEach(async ({ editPage }) => {
    await editPage.toggleSampleDiagrams();
  });

  test('opens built-in offline docs without external mermaid.js.org links', async ({
    editPage,
    page
  }) => {
    await expect(page.locator('a[href*="mermaid.js.org"]')).toHaveCount(0);
    await editPage.checkOfflineDoc('Flowchart', 'Flowchart');
  });

  test('scopes offline docs to the active diagram type and Config mode', async ({ editPage }) => {
    await editPage.loadSampleDiagram('Flowchart');
    await editPage.checkOfflineDoc('Flowchart', 'Flowchart');
    await editPage.setEditorMode('Config');
    await editPage.checkOfflineDoc('v13 Config', 'v13 Config Reference');
    await editPage.setEditorMode('Code');
    await editPage.checkOfflineDoc('Flowchart', 'Flowchart');

    await editPage.loadSampleDiagram('Sequence');
    await editPage.checkOfflineDoc('Sequence', 'Sequence');
    await editPage.setEditorMode('Config');
    await editPage.checkOfflineDoc('v13 Config', 'v13 Config Reference');
    await editPage.setEditorMode('Code');
    await editPage.checkOfflineDoc('Sequence', 'Sequence');

    await editPage.loadSampleDiagram('Class');
    await editPage.checkOfflineDoc('Class', 'Class');
    await editPage.setEditorMode('Config');
    await editPage.checkOfflineDoc('v13 Config', 'v13 Config Reference');
    await editPage.setEditorMode('Code');

    await editPage.loadSampleDiagram('Radar');
    await editPage.checkOfflineDoc('Radar', 'Radar');
    await editPage.setEditorMode('Config');
    await editPage.checkOfflineDoc('v13 Config', 'v13 Config Reference');
    await editPage.setEditorMode('Code');

    await editPage.loadSampleDiagram('State');
    await editPage.checkOfflineDoc('State', 'State');
  });
});
