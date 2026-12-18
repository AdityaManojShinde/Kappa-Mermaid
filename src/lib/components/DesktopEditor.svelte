<script lang="ts">
  import type { EditorProps } from '#lib/types.js';
  import { getSourceLink } from '#lib/util/sourceLink.svelte.js';
  import { validatedState } from '#lib/util/state.svelte.js';
  import { registerMermaid, snapshotOf, toRange } from '@mermaid-js/language-service-monaco';
  import { mode } from 'mode-watcher';
  import * as monaco from 'monaco-editor';
  import monacoEditorWorker from 'monaco-editor/editor/editor.worker?worker';
  import monacoJsonWorker from 'monaco-editor/language/json/json.worker?worker';
  import { onMount } from 'svelte';

  const link = getSourceLink();
  const { onUpdate }: EditorProps = $props();

  let divElement: HTMLDivElement | undefined = $state();
  let editor: monaco.editor.IStandaloneCodeEditor | undefined;
  let editorOptions = {
    fixedOverflowWidgets: true,
    lineNumbersMinChars: 4,
    minimap: {
      enabled: false
    },
    overviewRulerLanes: 0,
    'semanticHighlighting.enabled': true
  } satisfies monaco.editor.IStandaloneEditorConstructionOptions;
  let currentText = '';
  let isUpdatingFromState = false;

  let themesDefined = false;
  const ensureMermaidThemes = () => {
    if (themesDefined) {
      return;
    }
    themesDefined = true;
    monaco.editor.defineTheme('mermaid', {
      base: 'vs',
      colors: {},
      inherit: true,
      rules: [
        { foreground: '1f6feb', token: 'node' },
        { fontStyle: 'bold', foreground: '1f6feb', token: 'node.declaration' },
        { fontStyle: 'bold', foreground: '1f6feb', token: 'node.definition' },
        { foreground: '8250df', token: 'subgraph' },
        { fontStyle: 'bold', foreground: '8250df', token: 'subgraph.declaration' },
        { fontStyle: 'bold', foreground: '8250df', token: 'subgraph.definition' },
        { foreground: 'bc4c00', token: 'class' },
        { fontStyle: 'bold', foreground: 'bc4c00', token: 'class.declaration' },
        { fontStyle: 'bold', foreground: 'bc4c00', token: 'class.definition' },
        { foreground: '0070c1', token: 'enumMember' },
        { foreground: '795e26', token: 'function' },
        { foreground: '808080', token: 'macro' }
      ]
    });
    monaco.editor.defineTheme('mermaid-dark', {
      base: 'vs-dark',
      colors: {},
      inherit: true,
      rules: [
        { foreground: '9cdcfe', token: 'node' },
        { fontStyle: 'bold', foreground: '9cdcfe', token: 'node.declaration' },
        { fontStyle: 'bold', foreground: '9cdcfe', token: 'node.definition' },
        { foreground: 'c586c0', token: 'subgraph' },
        { fontStyle: 'bold', foreground: 'c586c0', token: 'subgraph.declaration' },
        { fontStyle: 'bold', foreground: 'c586c0', token: 'subgraph.definition' },
        { foreground: '4ec9b0', token: 'class' },
        { fontStyle: 'bold', foreground: '4ec9b0', token: 'class.declaration' },
        { fontStyle: 'bold', foreground: '4ec9b0', token: 'class.definition' },
        { foreground: '4fc1ff', token: 'enumMember' },
        { foreground: 'dcdcaa', token: 'function' },
        { foreground: 'cc6666', token: 'macro' }
      ]
    });
  };

  const applyEditorTheme = (currentMode: typeof mode.current) => {
    if (!editor) return;
    ensureMermaidThemes();
    monaco.editor.setTheme(currentMode === 'dark' ? 'mermaid-dark' : 'mermaid');
    divElement?.classList.toggle('mermaid-dark', currentMode === 'dark');
  };

  $effect(() => {
    applyEditorTheme(mode.current);
  });

  const jsonModel = monaco.editor.createModel(
    '',
    'json',
    monaco.Uri.parse('internal://config.json')
  );
  const mermaidModel = monaco.editor.createModel(
    '',
    'plaintext',
    monaco.Uri.parse('internal://mermaid.mmd')
  );

  onMount(() => {
    self.MonacoEnvironment = {
      getWorker(_, label) {
        if (label === 'json') {
          return new monacoJsonWorker();
        }
        return new monacoEditorWorker();
      }
    };

    if (!divElement) {
      throw new Error('divEl is undefined');
    }

    monaco.json.jsonDefaults.setDiagnosticsOptions({
      validate: true,
      enableSchemaRequest: false,
      schemas: []
    });

    const codeEditor = monaco.editor.create(divElement, editorOptions);
    editor = codeEditor;

    // Keep the model editable while the diagram language providers load.
    let registration: monaco.IDisposable | undefined;
    void registerMermaid(monaco)
      .then((handle) => {
        if (mermaidModel.isDisposed()) {
          handle.dispose();
          return;
        }
        registration = handle;
        monaco.editor.setModelLanguage(mermaidModel, handle.languageId);
        const marks = codeEditor.createDecorationsCollection();
        link.editor = {
          snapshot: () => snapshotOf(handle.service, mermaidModel),
          highlight: (ranges) => {
            marks.set(
              ranges.map((range) => ({
                range: toRange(mermaidModel, range),
                options: { inlineClassName: 'source-range' }
              }))
            );
          },
          reveal: (offset) => {
            const position = mermaidModel.getPositionAt(offset);
            codeEditor.setPosition(position);
            codeEditor.revealPositionInCenterIfOutsideViewport(position);
            codeEditor.focus();
          }
        };
      })
      .catch((error: unknown) => console.error('Failed to load Mermaid language support', error));

    codeEditor.onDidChangeCursorSelection(({ selection }) => {
      if (codeEditor.getModel() !== mermaidModel) return;
      // Replacing the code from state puts the caret at the end. That isn't the user's selection.
      link.move(
        isUpdatingFromState
          ? undefined
          : {
              start: mermaidModel.getOffsetAt(selection.getStartPosition()),
              end: mermaidModel.getOffsetAt(selection.getEndPosition())
            }
      );
    });

    codeEditor.onDidChangeModelContent(({ isFlush }) => {
      const newText = editor?.getValue();
      if (newText === undefined || currentText === newText || isFlush || isUpdatingFromState) {
        return;
      }
      currentText = newText;
      onUpdate(currentText);
    });

    applyEditorTheme(mode.current);

    const resizeObserver = new ResizeObserver((entries) => {
      editor?.layout({
        height: entries[0].contentRect.height,
        width: entries[0].contentRect.width
      });
    });

    if (divElement.parentElement) {
      resizeObserver.observe(divElement);
    }

    return () => {
      link.editor = undefined;
      resizeObserver.disconnect();
      jsonModel.dispose();
      mermaidModel.dispose();
      registration?.dispose();
      editor?.dispose();
    };
  });

  $effect(() => {
    const { editorMode, code, mermaid } = validatedState.current;
    if (!editor) {
      return;
    }

    const model = editorMode === 'code' ? mermaidModel : jsonModel;

    if (editor.getModel()?.id !== model.id) {
      editor.setModel(model);
    }

    // Update editor text if it's different
    const newText = editorMode === 'code' ? code : mermaid;
    if (newText !== currentText) {
      isUpdatingFromState = true;
      try {
        editor.setScrollTop(0);
        editor.pushUndoStop();
        editor.executeEdits('updateCode', [
          {
            range: model.getFullModelRange(),
            text: newText
          }
        ]);
        editor.pushUndoStop();
        currentText = newText;
      } finally {
        isUpdatingFromState = false;
      }
    }
  });
</script>

<div class="relative h-full grow overflow-hidden">
  <!-- Fixed context menus mount beside the editor and inherit Monaco's theme variables here. -->
  <div bind:this={divElement} id="editor" class="monaco-component h-full w-full"></div>
</div>
