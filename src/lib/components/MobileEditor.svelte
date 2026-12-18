<script lang="ts">
  import type { EditorProps } from '#lib/types.js';
  import { getSourceLink } from '#lib/util/sourceLink.svelte.js';
  import { validatedState } from '#lib/util/state.svelte.js';
  import { json } from '@codemirror/lang-json';
  import { Compartment, EditorState, type Extension } from '@codemirror/state';
  import { Decoration, EditorView, tooltips } from '@codemirror/view';
  import { vsCodeDark } from '@fsegurai/codemirror-theme-vscode-dark';
  import { vsCodeLight } from '@fsegurai/codemirror-theme-vscode-light';
  import { basicSetup } from 'codemirror';
  import { mode } from 'mode-watcher';
  import { onMount, tick } from 'svelte';

  let editorView = $state.raw<EditorView>();
  let mermaidLanguage = $state.raw<Extension>([]);
  const jsonLanguage = json();
  let editorContainer: HTMLDivElement;
  // Deliberately not $state: the sync effect below both reads and writes it,
  // so a reactive currentText would make every keystroke re-run the effect
  // against the not-yet-revalidated state and revert the user's input.
  let currentText = '';
  let currentLanguage: Extension | undefined;
  const themeCompartment = new Compartment();
  const link = getSourceLink();
  const marks = new Compartment();
  const mark = Decoration.mark({ class: 'source-range' });
  const languageCompartment = new Compartment();

  const kappaLightSurface = EditorView.theme(
    {
      '&': {
        backgroundColor: '#f7fbf8',
        color: '#0a1f15'
      },
      '&.cm-focused .cm-cursor': {
        borderLeftColor: '#059669'
      },
      '&.cm-focused .cm-selectionBackground, .cm-selectionBackground, .cm-content ::selection': {
        backgroundColor: '#b4e7ca'
      },
      '.cm-activeLine': {
        backgroundColor: '#ebf4ee'
      },
      '.cm-activeLineGutter': {
        backgroundColor: '#dcf2e4',
        color: '#059669'
      },
      '.cm-gutters': {
        backgroundColor: '#f0f8f3',
        borderRight: '1px solid #d1e4d8',
        color: '#5c7e6d'
      },
      '.cm-matchingBracket, &.cm-focused .cm-matchingBracket': {
        backgroundColor: '#c5ebd4',
        outline: '1px solid #059669'
      },
      '.cm-tooltip': {
        backgroundColor: '#ffffff',
        border: '1px solid #d1e4d8',
        color: '#0a1f15'
      },
      '.cm-tooltip.cm-tooltip-autocomplete > ul > li[aria-selected]': {
        backgroundColor: '#dcf2e4',
        color: '#064e3b'
      }
    },
    { dark: false }
  );

  const kappaDarkSurface = EditorView.theme(
    {
      '&': {
        backgroundColor: '#0b1410',
        color: '#ecfdf5'
      },
      '&.cm-focused .cm-cursor': {
        borderLeftColor: '#34d399'
      },
      '&.cm-focused .cm-selectionBackground, .cm-selectionBackground, .cm-content ::selection': {
        backgroundColor: '#164e38'
      },
      '.cm-activeLine': {
        backgroundColor: '#13241d'
      },
      '.cm-activeLineGutter': {
        backgroundColor: '#163a2b',
        color: '#34d399'
      },
      '.cm-gutters': {
        backgroundColor: '#101d17',
        borderRight: '1px solid #1f3b2e',
        color: '#5e8873'
      },
      '.cm-matchingBracket, &.cm-focused .cm-matchingBracket': {
        backgroundColor: '#1e4d39',
        outline: '1px solid #34d399'
      },
      '.cm-tooltip': {
        backgroundColor: '#101d17',
        border: '1px solid #1f3b2e',
        color: '#ecfdf5'
      },
      '.cm-tooltip.cm-tooltip-autocomplete > ul > li[aria-selected]': {
        backgroundColor: '#163a2b',
        color: '#d1fae5'
      }
    },
    { dark: true }
  );

  const kappaLightTheme: Extension = [vsCodeLight, kappaLightSurface];
  const kappaDarkTheme: Extension = [vsCodeDark, kappaDarkSurface];

  const { onUpdate }: EditorProps = $props();

  $effect(() => {
    editorView?.dispatch({
      effects: themeCompartment.reconfigure(
        mode.current === 'dark' ? kappaDarkTheme : kappaLightTheme
      )
    });
  });

  onMount(() => {
    void import('@mermaid-js/language-service-codemirror')
      .then(async ({ mermaid, mermaidSnapshot }) => {
        const extension = await mermaid();
        const view = editorView;
        if (!view) return;
        mermaidLanguage = extension;
        await tick();
        if (editorView !== view) return;
        link.editor = {
          snapshot: () => mermaidSnapshot(view.state),
          highlight: (ranges) => {
            const decorations = Decoration.set(
              ranges.filter((r) => r.end > r.start).map((r) => mark.range(r.start, r.end)),
              true
            );
            view.dispatch({ effects: marks.reconfigure(EditorView.decorations.of(decorations)) });
          },
          reveal: (offset) => {
            view.dispatch({ selection: { anchor: offset }, scrollIntoView: true });
            view.focus();
          }
        };
      })
      .catch((error: unknown) => console.error('Failed to load Mermaid language support', error));
    editorView = new EditorView({
      state: EditorState.create({
        doc: currentText,
        extensions: [
          basicSetup,
          tooltips({ parent: document.body }),
          marks.of([]),
          languageCompartment.of([]),
          themeCompartment.of(mode.current === 'dark' ? kappaDarkTheme : kappaLightTheme),
          EditorView.updateListener.of((update) => {
            if (update.selectionSet) {
              const { from, to } = update.state.selection.main;
              link.move({ start: from, end: to });
            }
            if (update.docChanged) {
              const newText = update.state.doc.toString();
              if (currentText === newText) {
                return;
              }
              currentText = newText;
              onUpdate(newText);
            }
          }),
          EditorView.theme({
            '&.cm-focused': {
              outline: 'none'
            },
            '&.cm-editor': {
              height: '100%'
            },
            '&.cm-scroller': {
              overflow: 'auto'
            }
          })
        ]
      }),
      parent: editorContainer
    });

    return () => {
      link.editor = undefined;
      editorView?.destroy();
      editorView = undefined;
      currentLanguage = undefined;
    };
  });

  $effect(() => {
    const { editorMode, code, mermaid } = validatedState.current;
    if (!editorView) {
      return;
    }
    const nextLanguage = editorMode === 'config' ? jsonLanguage : mermaidLanguage;
    const text = editorMode === 'code' ? code : mermaid;
    const changes =
      currentText === text
        ? undefined
        : {
            from: 0,
            insert: text,
            to: editorView.state.doc.length
          };
    const effects =
      currentLanguage === nextLanguage ? undefined : languageCompartment.reconfigure(nextLanguage);
    if (!changes && !effects) {
      return;
    }
    currentText = text;
    currentLanguage = nextLanguage;
    editorView.dispatch({
      ...(changes && { changes }),
      ...(effects && { effects })
    });
  });
</script>

<div bind:this={editorContainer} class="size-full"></div>
