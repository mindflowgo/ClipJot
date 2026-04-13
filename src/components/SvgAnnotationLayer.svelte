<script lang="ts">
  import type {
    Annotation,
    RectAnnotation as RectAnnotationType,
    EllipseAnnotation as EllipseAnnotationType,
    ArrowAnnotation as ArrowAnnotationType,
    LineAnnotation as LineAnnotationType,
    CalloutAnnotation as CalloutAnnotationType,
    TextAnnotation as TextAnnotationType,
  } from "../types/annotations";
  import { createEventDispatcher } from "svelte";
  import { useSelection } from "../composables/useSelection";
  import { useToolStore } from "../composables/useToolStore";
  import { useTextEditing } from "../composables/useTextEditing";
  import { getAnnotationBounds } from "../types/annotations";
  import SelectionHandles from "./SelectionHandles.svelte";
  import RectAnnotation from "./annotations/RectAnnotation.svelte";
  import EllipseAnnotation from "./annotations/EllipseAnnotation.svelte";
  import ArrowAnnotation from "./annotations/ArrowAnnotation.svelte";
  import LineAnnotation from "./annotations/LineAnnotation.svelte";
  import CalloutAnnotation from "./annotations/CalloutAnnotation.svelte";
  import TextAnnotation from "./annotations/TextAnnotation.svelte";

  const { annotations, imageWidth, imageHeight } = $props<{
    annotations: Annotation[];
    imageWidth: number;
    imageHeight: number;
  }>();

  const dispatch = createEventDispatcher<{
    "start-text-editing": string;
    "resize-text": { annotationId: string; width: number; newX: number };
    "update-annotation": { annotationId: string; patch: Partial<Annotation> };
    "commit-annotation-update": {
      annotationId: string;
      before: Partial<Annotation>;
      after: Partial<Annotation>;
    };
  }>();

  const { editingAnnotationId } = useTextEditing();
  let editingAnnotationIdValue = $state<string | null>(editingAnnotationId.value);

  $effect(() => {
    const unsubscribe = editingAnnotationId.subscribe((value) => {
      editingAnnotationIdValue = value;
    });
    return () => unsubscribe();
  });

  const { selectedIds, select, deselect } = useSelection();
  let selectedIdsValue = $state<Set<string>>(selectedIds.value);

  $effect(() => {
    const unsubscribe = selectedIds.subscribe((value) => {
      selectedIdsValue = value;
    });
    return () => unsubscribe();
  });

  const { activeTool } = useToolStore();
  let activeToolValue = $state(activeTool.value);

  $effect(() => {
    const unsubscribe = activeTool.subscribe((value) => {
      activeToolValue = value;
    });
    return () => unsubscribe();
  });

  /** Whether the SVG layer should be interactive (select tool active) */
  const isSelectMode = $derived(activeToolValue === "select");

  const annotationById = $derived.by(() => {
    const map = new Map<string, Annotation>();
    for (const annotation of annotations) {
      map.set(annotation.id, annotation);
    }
    return map;
  });

  const selectedIdsList = $derived.by(() => [...selectedIdsValue]);

  function onStartTextEditing(id: string): void {
    dispatch("start-text-editing", id);
  }

  function onAnnotationSelect(id: string, additive: boolean): void {
    select(id, additive);
  }

  /** Deselect all when clicking empty SVG background in select mode */
  function onBackgroundPointerDown(): void {
    if (isSelectMode) {
      deselect();
    }
  }

  function handleSvgPointerDown(event: PointerEvent): void {
    if (event.target !== event.currentTarget) {
      return
    }

    onBackgroundPointerDown()
  }

  function onResizeText(annotationId: string, width: number, newX: number): void {
    dispatch("resize-text", { annotationId, width, newX });
  }

  function onUpdateAnnotation(annotationId: string, patch: Partial<Annotation>): void {
    dispatch("update-annotation", { annotationId, patch });
  }

  function onCommitAnnotationUpdate(
    annotationId: string,
    before: Partial<Annotation>,
    after: Partial<Annotation>,
  ): void {
    dispatch("commit-annotation-update", { annotationId, before, after });
  }
</script>

<svg
  class="svg-annotation-layer"
  class:svg-annotation-layer--select-mode={isSelectMode}
  viewBox={`0 0 ${imageWidth} ${imageHeight}`}
  xmlns="http://www.w3.org/2000/svg"
  onpointerdown={handleSvgPointerDown}
>
  <!-- Render each annotation based on type -->
  {#each annotations as annotation (annotation.id)}
    <g>
      <!-- Rectangle annotation -->
      {#if annotation.type === "rect"}
        <RectAnnotation
          annotation={annotation as RectAnnotationType}
          onSelect={onAnnotationSelect}
        />
      {/if}

      <!-- Ellipse annotation -->
      {#if annotation.type === "ellipse"}
        <EllipseAnnotation
          annotation={annotation as EllipseAnnotationType}
          onSelect={onAnnotationSelect}
        />
      {/if}

      <!-- Arrow annotation (quadratic Bezier with arrowhead) -->
      {#if annotation.type === "arrow"}
        <ArrowAnnotation
          annotation={annotation as ArrowAnnotationType}
          onSelect={onAnnotationSelect}
        />
      {/if}

      <!-- Line annotation (simple straight line) -->
      {#if annotation.type === "line"}
        <LineAnnotation
          annotation={annotation as LineAnnotationType}
          onSelect={onAnnotationSelect}
        />
      {/if}

      <!-- Callout annotation (numbered circle) -->
      {#if annotation.type === "callout"}
        <CalloutAnnotation annotation={annotation as CalloutAnnotationType} />
      {/if}

      <!-- Text annotation (rich text box) -->
      {#if annotation.type === "text"}
        <TextAnnotation
          annotation={annotation as TextAnnotationType}
          isEditing={editingAnnotationIdValue === annotation.id}
          onSelect={onAnnotationSelect}
          onStartEditing={onStartTextEditing}
        />
      {/if}
    </g>
  {/each}

  <!-- Selection handles for selected annotations -->
  {#each selectedIdsList as id (id)}
    {@const selectedAnnotation = annotationById.get(id)}
    {#if selectedAnnotation}
      <SelectionHandles
        annotation={selectedAnnotation}
        bounds={getAnnotationBounds(selectedAnnotation)}
        onResizeText={onResizeText}
        onUpdate={onUpdateAnnotation}
        onUpdateCommit={onCommitAnnotationUpdate}
      />
    {/if}
  {/each}
</svg>

<style>
  .svg-annotation-layer {
    position: absolute;
    top: 0;
    left: 0;
    width: 100%;
    height: 100%;
    z-index: 4;
    pointer-events: none;
    overflow: visible;
  }

  .svg-annotation-layer--select-mode {
    pointer-events: auto;
    cursor: default;
  }
</style>
