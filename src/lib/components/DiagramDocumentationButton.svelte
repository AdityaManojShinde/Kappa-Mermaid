<script lang="ts">
  import OfflineDocsDrawer from '#lib/components/OfflineDocsDrawer.svelte';
  import { Button } from '#lib/components/ui/button/index.js';
  import { TID } from '#lib/constants.js';
  import { findDiagramReference } from '#lib/data/diagramReference.js';
  import { describeDiagram } from '#lib/util/diagramTypes.js';
  import { validatedState } from '#lib/util/state.svelte.js';
  import BookIcon from '~icons/material-symbols/book-2-outline-rounded';

  let isDocsOpen = $state(false);

  const docTarget = $derived.by(() => {
    const { diagramType, editorMode } = validatedState.current;
    if (editorMode === 'config') {
      return { editorMode, label: 'v13 Config' };
    }
    const ref = findDiagramReference(diagramType);
    const id = ref?.title ?? describeDiagram(diagramType)?.id ?? 'Diagram';
    return { editorMode, label: id };
  });
</script>

<Button
  variant="ghost"
  data-testid={TID.diagramDocumentationButton}
  title="Open offline syntax reference for {docTarget.label}"
  onclick={() => (isDocsOpen = true)}>
  <BookIcon />
  Docs
</Button>

<OfflineDocsDrawer
  bind:open={isDocsOpen}
  diagramType={validatedState.current.diagramType}
  editorMode={validatedState.current.editorMode} />
