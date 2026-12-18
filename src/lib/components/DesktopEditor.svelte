<script lang="ts">
  import type { EditorProps } from '#lib/types.js';
  import { getMermaidMonacoSchemas } from '#lib/util/mermaidConfigSchema.js';
  import { getSourceLink } from '#lib/util/sourceLink.svelte.js';
  import { validatedState } from '#lib/util/state.svelte.js';
  import { registerMermaid, snapshotOf, toRange } from '@mermaid-js/language-service-monaco';
  import { mode } from 'mode-watcher';
  import * as monaco from 'monaco-editor';
  import monacoEditorWorker from 'monaco-editor/editor/editor.worker?worker';
  import monacoJsonWorker from 'monaco-editor/language/json/json.worker?worker';
  import { onMount } from 'svelte';

  const link = getSourceLink();
  const {
    onRegisterReveal,
    onUpdate
  }: EditorProps & {
    onRegisterReveal?: (reveal: ((line: number, column?: number) => void) | undefined) => void;
  } = $props();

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
  const ensureKappaThemes = () => {
    if (themesDefined) {
      return;
    }
    themesDefined = true;
    monaco.editor.defineTheme('kappa-light', {
      base: 'vs',
      colors: {
        'editor.background': '#f7fbf8',
        'editor.foreground': '#0a1f15',
        'editor.lineHighlightBackground': '#ebf4ee',
        'editor.selectionBackground': '#b4e7ca',
        'editor.selectionHighlightBackground': '#dcf2e480',
        'editorCursor.foreground': '#059669',
        'editorGutter.background': '#f7fbf8',
        'editorHoverWidget.background': '#ffffff',
        'editorHoverWidget.border': '#d1e4d8',
        'editorLineNumber.activeForeground': '#059669',
        'editorLineNumber.foreground': '#6e9482',
        'editorSuggestWidget.background': '#ffffff',
        'editorSuggestWidget.border': '#d1e4d8',
        'editorSuggestWidget.selectedBackground': '#dcf2e4',
        'editorWidget.background': '#ffffff',
        'editorWidget.border': '#d1e4d8'
      },
      inherit: true,
      rules: [
        { foreground: '047857', token: 'node' },
        { fontStyle: 'bold', foreground: '047857', token: 'node.declaration' },
        { fontStyle: 'bold', foreground: '047857', token: 'node.definition' },
        { foreground: '0f766e', token: 'subgraph' },
        { fontStyle: 'bold', foreground: '0f766e', token: 'subgraph.declaration' },
        { fontStyle: 'bold', foreground: '0f766e', token: 'subgraph.definition' },
        { foreground: 'b45309', token: 'class' },
        { fontStyle: 'bold', foreground: 'b45309', token: 'class.declaration' },
        { fontStyle: 'bold', foreground: 'b45309', token: 'class.definition' },
        { foreground: '0369a1', token: 'enumMember' },
        { foreground: '065f46', token: 'function' },
        { foreground: 'b45309', token: 'macro' },
        { foreground: 'b45309', token: 'annotation.mermaid' },
        { fontStyle: 'bold', foreground: '059669', token: 'keyword' },
        { fontStyle: 'bold', foreground: '059669', token: 'keyword.mermaid' },
        { foreground: '0d9488', token: 'operator' },
        { foreground: '0d9488', token: 'operator.mermaid' },
        { foreground: '15803d', token: 'string' },
        { foreground: '15803d', token: 'string.mermaid' },
        { foreground: '0f766e', token: 'string.key.json' },
        { foreground: '15803d', token: 'string.value.json' },
        { foreground: 'd97706', token: 'number' },
        { foreground: 'd97706', token: 'number.json' },
        { fontStyle: 'italic', foreground: '5c7e6d', token: 'comment' },
        { fontStyle: 'italic', foreground: '5c7e6d', token: 'comment.mermaid' }
      ]
    });
    monaco.editor.defineTheme('kappa-dark', {
      base: 'vs-dark',
      colors: {
        'editor.background': '#0b1410',
        'editor.foreground': '#ecfdf5',
        'editor.lineHighlightBackground': '#13241d',
        'editor.selectionBackground': '#164e38',
        'editor.selectionHighlightBackground': '#10b98126',
        'editorCursor.foreground': '#34d399',
        'editorGutter.background': '#0b1410',
        'editorHoverWidget.background': '#101d17',
        'editorHoverWidget.border': '#1f3b2e',
        'editorLineNumber.activeForeground': '#34d399',
        'editorLineNumber.foreground': '#4f7a66',
        'editorSuggestWidget.background': '#101d17',
        'editorSuggestWidget.border': '#1f3b2e',
        'editorSuggestWidget.selectedBackground': '#163a2b',
        'editorWidget.background': '#101d17',
        'editorWidget.border': '#1f3b2e'
      },
      inherit: true,
      rules: [
        { foreground: '6ee7b7', token: 'node' },
        { fontStyle: 'bold', foreground: '6ee7b7', token: 'node.declaration' },
        { fontStyle: 'bold', foreground: '6ee7b7', token: 'node.definition' },
        { foreground: '5eead4', token: 'subgraph' },
        { fontStyle: 'bold', foreground: '5eead4', token: 'subgraph.declaration' },
        { fontStyle: 'bold', foreground: '5eead4', token: 'subgraph.definition' },
        { foreground: 'fbbf24', token: 'class' },
        { fontStyle: 'bold', foreground: 'fbbf24', token: 'class.declaration' },
        { fontStyle: 'bold', foreground: 'fbbf24', token: 'class.definition' },
        { foreground: '38bdf8', token: 'enumMember' },
        { foreground: 'a7f3d0', token: 'function' },
        { foreground: 'f59e0b', token: 'macro' },
        { foreground: 'f59e0b', token: 'annotation.mermaid' },
        { fontStyle: 'bold', foreground: '34d399', token: 'keyword' },
        { fontStyle: 'bold', foreground: '34d399', token: 'keyword.mermaid' },
        { foreground: '2dd4bf', token: 'operator' },
        { foreground: '2dd4bf', token: 'operator.mermaid' },
        { foreground: '86efac', token: 'string' },
        { foreground: '86efac', token: 'string.mermaid' },
        { foreground: '5eead4', token: 'string.key.json' },
        { foreground: '86efac', token: 'string.value.json' },
        { foreground: 'fcd34d', token: 'number' },
        { foreground: 'fcd34d', token: 'number.json' },
        { fontStyle: 'italic', foreground: '6b9480', token: 'comment' },
        { fontStyle: 'italic', foreground: '6b9480', token: 'comment.mermaid' }
      ]
    });
  };

  const applyEditorTheme = (currentMode: typeof mode.current) => {
    if (!editor) return;
    ensureKappaThemes();
    monaco.editor.setTheme(currentMode === 'dark' ? 'kappa-dark' : 'kappa-light');
    divElement?.classList.toggle('kappa-dark', currentMode === 'dark');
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
      enableSchemaRequest: false,
      schemas: getMermaidMonacoSchemas(),
      validate: true
    });

    const codeEditor = monaco.editor.create(divElement, editorOptions);
    editor = codeEditor;

    onRegisterReveal?.((line, column = 1) => {
      const model = codeEditor.getModel();
      if (!model) {
        return;
      }
      const lineNumber = Math.max(1, Math.min(line, model.getLineCount()));
      const maxColumn = model.getLineMaxColumn(lineNumber);
      const targetColumn = Math.max(1, Math.min(column, maxColumn));
      const position = { column: targetColumn, lineNumber };
      codeEditor.setPosition(position);
      codeEditor.revealPositionInCenterIfOutsideViewport(position);
      codeEditor.focus();
    });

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
      onRegisterReveal?.(undefined);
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
