<script lang="ts">
  import { tick } from "svelte";
  import { ref } from "../lib/reactivity";
  import { useTabStore } from "../composables/useTabStore";
  import { useAnnotationStore } from "../composables/useAnnotationStore";
  import { useTextEditing } from "../composables/useTextEditing";
  import { useToolStore } from "../composables/useToolStore";
  import { useSelection } from "../composables/useSelection";
  import { useRedactionStore } from "../composables/useRedaction";
  import { createViewportContext } from "../composables/useZoom";
  import { useSettings } from "../composables/useSettings";
  import { createSvgMutateCommand } from "../commands/SvgMutateCommand";
  import { createSvgCreateCommand } from "../commands/SvgCreateCommand";
  import { createRedactionCreateCommand } from "../commands/RedactionCreateCommand";
  import { createCropCommand } from "../commands/CropCommand";
  import {
    isFreehandTool,
    isShapeTool,
    isLineTool,
  } from "../types/tools";
  import type {
    TextAnnotation,
    ArrowAnnotation,
    LineAnnotation,
    CalloutAnnotation,
    Annotation,
  } from "../types/annotations";
  import type { CropBounds } from "../types/crop";
  import type { RedactionRegion } from "../types/redaction";
  import {
    SOLID_DEFAULT_COLOR,
    blockSizeForStrength,
    blurRadiusForStrength,
  } from "../types/redaction";
  import EmptyClipboard from "./EmptyClipboard.svelte";
  import RedactionCanvas from "./RedactionCanvas.svelte";
  import FreehandCanvas from "./FreehandCanvas.svelte";
  import SvgAnnotationLayer from "./SvgAnnotationLayer.svelte";
  import TextEditor from "./TextEditor.svelte";
  import CropOverlay from "./CropOverlay.svelte";
  import ContextualPanel from "./ContextualPanel.svelte";

  const { onCropPendingChange, onFitToWindowChange } = $props<{
    onCropPendingChange?: (pending: boolean) => void;
    onFitToWindowChange?: (isFit: boolean) => void;
  }>();

  const { activeTab, promoteClipboardTab } = useTabStore();

  const { editingAnnotationId, startEditing, commitEdit, cancelEdit } =
    useTextEditing();

  const {
    activeTool,
    settingsVersion,
    setTool,
    getShapeSettings,
    getLineSettings,
    getCalloutSettings,
    getTextSettings,
    getRedactSettings,
    getCropSettings,
  } = useToolStore();

  const { deselect } = useSelection();
  const { zoomSensitivity } = useSettings();

  const hasImage = $derived($activeTab?.imageUrl != null);

  let freehandCanvasRef = $state<any>(null);
  let redactionCanvasRef = $state<any>(null);
  let cropOverlayRef = $state<any>(null);
  const freehandCanvasEl = $derived(
    freehandCanvasRef?.getCanvas?.() ?? null,
  );

  const annotationStore = $derived(
    $activeTab ? useAnnotationStore($activeTab.annotationState) : null,
  );
  let annotationsValue = $state<Annotation[]>([]);

  $effect(() => {
    const store = annotationStore;
    annotationsValue = store?.annotations.value ?? [];

    if (!store) {
      return;
    }

    return store.annotations.subscribe((value) => {
      annotationsValue = value;
    });
  });

  const annotationsById = $derived.by(() => {
    const map = new Map<string, Annotation>();
    for (const annotation of annotationsValue) {
      map.set(annotation.id, annotation);
    }
    return map;
  });

  const editingTextAnnotation = $derived.by(() => {
    if (!$editingAnnotationId) {
      return null;
    }

    const annotation = annotationsById.get($editingAnnotationId);

    return annotation?.type === "text" ? (annotation as TextAnnotation) : null;
  });

  function onStartTextEditing(id: string): void {
    const annotation = annotationStore?.getAnnotation(id);
    if (annotation?.type === "text") {
      startEditing(id, (annotation as TextAnnotation).htmlContent);
    }
  }

  function onTextCommit(
    annotationId: string,
    newHtml: string,
    width: number,
    height: number,
  ): void {
    if (!annotationStore || !$activeTab) {
      return;
    }

    const session = commitEdit();
    if (!session) {
      return;
    }

    const annotation = annotationStore.getAnnotation(annotationId);
    const prevWidth = annotation?.type === "text" ? annotation.width : 200;
    const prevHeight = annotation?.type === "text" ? annotation.height : 40;

    const cmd = createSvgMutateCommand(
      annotationId,
      {
        htmlContent: session.previousHtml,
        width: prevWidth,
        height: prevHeight,
      },
      { htmlContent: newHtml, width, height },
      annotationStore.updateAnnotation,
    );

    cmd.execute();
    $activeTab.undoRedo.push(cmd);
  }

  function onTextCancel(): void {
    cancelEdit();
  }

  function onTextResize(
    annotationId: string,
    width: number,
    height: number,
  ): void {
    annotationStore?.updateAnnotation(annotationId, { width, height });
  }

  function onTextLockWidth(
    annotationId: string,
    width: number,
    newX?: number,
  ): void {
    if (!annotationStore) {
      return;
    }

    const patch: Record<string, unknown> = { fixedWidth: true, width };
    if (newX !== undefined) {
      patch.x = newX;
    }

    annotationStore.updateAnnotation(annotationId, patch);
  }

  function onUpdateAnnotation(
    annotationId: string,
    patch: Partial<Annotation>,
  ): void {
    annotationStore?.updateAnnotation(annotationId, patch);
  }

  function onCommitAnnotationUpdate(
    annotationId: string,
    before: Partial<Annotation>,
    after: Partial<Annotation>,
  ): void {
    if (!annotationStore || !$activeTab) {
      return;
    }

    const cmd = createSvgMutateCommand(
      annotationId,
      before,
      after,
      annotationStore.updateAnnotation,
    );

    $activeTab.undoRedo.push(cmd);
    promoteIfClipboard();
  }

  function onTextDelete(annotationId: string): void {
    cancelEdit();
    annotationStore?.removeAnnotation(annotationId);
  }

  const cropAspectRatio = $derived.by(() => {
    void $settingsVersion;
    return getCropSettings().aspectRatio;
  });

  function onCropConfirm(bounds: CropBounds): void {
    const tab = $activeTab;
    if (!tab) {
      return;
    }

    const cmd = createCropCommand(
      tab.cropState.cropBounds.value,
      bounds,
      tab.cropState.cropBounds,
    );

    cmd.execute();
    tab.undoRedo.push(cmd);
    promoteIfClipboard();
    onCropPendingChange?.(false);
    setTool("select");
  }

  function onCropCancel(): void {
    onCropPendingChange?.(false);
  }

  function onCropPendingUpdate(bounds: CropBounds | null): void {
    onCropPendingChange?.(bounds !== null);
  }

  const overlayPointerEvents = $derived.by(() => {
    const tool = $activeTool;
    if (isFreehandTool(tool) || tool === "crop" || tool === "select") {
      return "none";
    }
    return "auto";
  });

  const overlayCursor = $derived.by(() => {
    const tool = $activeTool;
    if (tool === "select") return "default";
    if (tool === "text" || tool === "callout") return "text";
    return "crosshair";
  });

  const layersCursor = $derived($activeTool === "select" ? "default" : undefined);

  function promoteIfClipboard(): void {
    if ($activeTab?.type === "clipboard") {
      void promoteClipboardTab();
    }
  }

  interface DragState {
    kind: "shape" | "line" | "redact";
    originX: number;
    originY: number;
    currentX: number;
    currentY: number;
  }

  let dragState: DragState | null = null;

  let previewRect = $state<{
    x: number;
    y: number;
    width: number;
    height: number;
  } | null>(null);

  let previewLine = $state<{
    x1: number;
    y1: number;
    x2: number;
    y2: number;
  } | null>(null);

  function onOverlayPointerDown(event: PointerEvent): void {
    if (event.button !== 0) {
      return;
    }

    const tab = $activeTab;
    if (!tab) {
      return;
    }

    const rect = viewportRef?.getBoundingClientRect();
    if (!rect) {
      return;
    }

    const point = screenToImage(
      event.clientX - rect.left,
      event.clientY - rect.top,
    );

    const tool = $activeTool;

    if (tool === "select") {
      deselect();
      return;
    }

    if (isShapeTool(tool)) {
      dragState = {
        kind: "shape",
        originX: point.x,
        originY: point.y,
        currentX: point.x,
        currentY: point.y,
      };
      previewRect = { x: point.x, y: point.y, width: 0, height: 0 };
      (event.target as HTMLElement).setPointerCapture(event.pointerId);
      return;
    }

    if (isLineTool(tool)) {
      dragState = {
        kind: "line",
        originX: point.x,
        originY: point.y,
        currentX: point.x,
        currentY: point.y,
      };
      previewLine = {
        x1: point.x,
        y1: point.y,
        x2: point.x,
        y2: point.y,
      };
      (event.target as HTMLElement).setPointerCapture(event.pointerId);
      return;
    }

    if (tool === "redact") {
      dragState = {
        kind: "redact",
        originX: point.x,
        originY: point.y,
        currentX: point.x,
        currentY: point.y,
      };
      previewRect = { x: point.x, y: point.y, width: 0, height: 0 };
      (event.target as HTMLElement).setPointerCapture(event.pointerId);
      return;
    }

    if (tool === "callout") {
      if (!annotationStore) {
        return;
      }

      const settings = getCalloutSettings();
      const callout: CalloutAnnotation = {
        id: crypto.randomUUID(),
        type: "callout",
        x: point.x,
        y: point.y,
        rotation: 0,
        strokeColor: settings.fillColor,
        strokeWidth: 0,
        selected: false,
        number: annotationStore.getNextCalloutNumber(),
        radius: settings.radius,
        fillColor: settings.fillColor,
      };

      const cmd = createSvgCreateCommand(
        callout,
        annotationStore.addAnnotation,
        (id) => {
          annotationStore?.removeAnnotation(id);
        },
      );

      tab.undoRedo.push(cmd);
      promoteIfClipboard();
      return;
    }

    if (tool === "text") {
      if ($editingAnnotationId || !annotationStore) {
        return;
      }

      const settings = getTextSettings();
      const text: TextAnnotation = {
        id: crypto.randomUUID(),
        type: "text",
        x: point.x,
        y: point.y,
        width: 200,
        height: 40,
        rotation: 0,
        strokeColor: settings.color,
        strokeWidth: 0,
        selected: false,
        htmlContent: "",
        fontFamily: "sans-serif",
        fontSize: settings.fontSize,
        fill: false,
        fillColor: "#000000",
        fixedWidth: false,
      };

      const cmd = createSvgCreateCommand(
        text,
        annotationStore.addAnnotation,
        (id) => {
          annotationStore?.removeAnnotation(id);
        },
      );

      tab.undoRedo.push(cmd);
      promoteIfClipboard();
      startEditing(text.id, text.htmlContent);
    }
  }

  function onOverlayPointerMove(event: PointerEvent): void {
    if (!dragState) {
      return;
    }

    const rect = viewportRef?.getBoundingClientRect();
    if (!rect) {
      return;
    }

    const point = screenToImage(
      event.clientX - rect.left,
      event.clientY - rect.top,
    );

    dragState.currentX = point.x;
    dragState.currentY = point.y;

    if (dragState.kind === "shape" || dragState.kind === "redact") {
      let width = Math.abs(point.x - dragState.originX);
      let height = Math.abs(point.y - dragState.originY);

      if (event.shiftKey && dragState.kind === "shape") {
        const size = Math.max(width, height);
        width = size;
        height = size;
      }

      const x =
        point.x >= dragState.originX
          ? dragState.originX
          : dragState.originX - width;
      const y =
        point.y >= dragState.originY
          ? dragState.originY
          : dragState.originY - height;

      previewRect = { x, y, width, height };
    } else if (dragState.kind === "line") {
      previewLine = {
        x1: dragState.originX,
        y1: dragState.originY,
        x2: point.x,
        y2: point.y,
      };
    }
  }

  const MIN_DRAG_SIZE = 5;

  function onOverlayPointerUp(): void {
    const tab = $activeTab;
    if (!dragState || !tab || !annotationStore) {
      resetDrag();
      return;
    }

    if (dragState.kind === "shape") {
      const preview = previewRect;
      if (!preview || preview.width < MIN_DRAG_SIZE || preview.height < MIN_DRAG_SIZE) {
        resetDrag();
        return;
      }

      const tool = $activeTool;
      if (!isShapeTool(tool)) {
        resetDrag();
        return;
      }

      const settings = getShapeSettings(tool);
      const annotation: Annotation =
        tool === "rect"
          ? {
              id: crypto.randomUUID(),
              type: "rect",
              x: preview.x,
              y: preview.y,
              width: preview.width,
              height: preview.height,
              rotation: 0,
              strokeColor: settings.color,
              strokeWidth: settings.width,
              selected: false,
              fill: settings.fill,
              fillColor: settings.fillColor,
              fillOpacity: settings.fillOpacity,
            }
          : {
              id: crypto.randomUUID(),
              type: "ellipse",
              x: preview.x,
              y: preview.y,
              width: preview.width,
              height: preview.height,
              rotation: 0,
              strokeColor: settings.color,
              strokeWidth: settings.width,
              selected: false,
              fill: settings.fill,
              fillColor: settings.fillColor,
              fillOpacity: settings.fillOpacity,
            };

      const cmd = createSvgCreateCommand(
        annotation,
        annotationStore.addAnnotation,
        (id) => {
          annotationStore?.removeAnnotation(id);
        },
      );

      tab.undoRedo.push(cmd);
    } else if (dragState.kind === "line") {
      const preview = previewLine;
      if (!preview) {
        resetDrag();
        return;
      }

      const dx = Math.abs(preview.x2 - preview.x1);
      const dy = Math.abs(preview.y2 - preview.y1);
      if (dx < MIN_DRAG_SIZE && dy < MIN_DRAG_SIZE) {
        resetDrag();
        return;
      }

      const tool = $activeTool;
      if (!isLineTool(tool)) {
        resetDrag();
        return;
      }

      const settings = getLineSettings(tool);
      const annotation: Annotation =
        tool === "arrow"
          ? ({
              id: crypto.randomUUID(),
              type: "arrow",
              x: preview.x1,
              y: preview.y1,
              endX: preview.x2,
              endY: preview.y2,
              controlX: 0,
              controlY: 0,
              rotation: 0,
              strokeColor: settings.color,
              strokeWidth: settings.width,
              selected: false,
            } satisfies ArrowAnnotation)
          : ({
              id: crypto.randomUUID(),
              type: "line",
              x: preview.x1,
              y: preview.y1,
              endX: preview.x2,
              endY: preview.y2,
              rotation: 0,
              strokeColor: settings.color,
              strokeWidth: settings.width,
              selected: false,
            } satisfies LineAnnotation);

      const cmd = createSvgCreateCommand(
        annotation,
        annotationStore.addAnnotation,
        (id) => {
          annotationStore?.removeAnnotation(id);
        },
      );

      tab.undoRedo.push(cmd);
    } else if (dragState.kind === "redact") {
      const preview = previewRect;
      if (!preview || preview.width < MIN_DRAG_SIZE || preview.height < MIN_DRAG_SIZE) {
        resetDrag();
        return;
      }

      const settings = getRedactSettings();
      const redactionStore = useRedactionStore(tab.redactionState);
      const region: RedactionRegion = {
        id: crypto.randomUUID(),
        x: Math.round(preview.x),
        y: Math.round(preview.y),
        width: Math.round(preview.width),
        height: Math.round(preview.height),
        style: settings.style,
        solidColor: SOLID_DEFAULT_COLOR,
        blockSize: blockSizeForStrength(settings.strength),
        blurRadius: blurRadiusForStrength(settings.strength),
      };

      const cmd = createRedactionCreateCommand(
        region,
        redactionStore.addRegion,
        (id) => {
          redactionStore.removeRegion(id);
        },
      );

      tab.undoRedo.push(cmd);
    }

    promoteIfClipboard();
    resetDrag();
  }

  function resetDrag(): void {
    dragState = null;
    previewRect = null;
    previewLine = null;
  }

  let activeCropBounds = $state<CropBounds | null>(null);

  $effect(() => {
    const tab = $activeTab;
    const tool = $activeTool;

    if (!tab) {
      activeCropBounds = null;
      return;
    }

    const applyCropBounds = (value: CropBounds | null): void => {
      activeCropBounds = tool === "crop" ? null : value;
    };

    applyCropBounds(tab.cropState.cropBounds.value);

    return tab.cropState.cropBounds.subscribe((value) => {
      applyCropBounds(value);
    });
  });

  const imageWidth = $derived(activeCropBounds?.width ?? $activeTab?.imageWidth ?? 0);
  const imageHeight = $derived(
    activeCropBounds?.height ?? $activeTab?.imageHeight ?? 0,
  );

  const imageWidthRef = ref(0);
  const imageHeightRef = ref(0);

  $effect(() => {
    imageWidthRef.value = imageWidth;
  });

  $effect(() => {
    imageHeightRef.value = imageHeight;
  });

  const viewport = createViewportContext(imageWidthRef, imageHeightRef);

  let viewportTransformStyle = $state(viewport.transformStyle.value);
  let viewportScale = $state(viewport.scale.value);

  $effect(() => {
    return viewport.transformStyle.subscribe((value) => {
      viewportTransformStyle = value;
    });
  });

  $effect(() => {
    return viewport.scale.subscribe((value) => {
      viewportScale = value;
    });
  });

  const cropContentTransform = $derived.by(() => {
    if (!activeCropBounds) {
      return undefined;
    }
    return `translate(${-activeCropBounds.x}px, ${-activeCropBounds.y}px)`;
  });

  function screenToImage(sx: number, sy: number): { x: number; y: number } {
    const point = viewport.screenToImage(sx, sy);
    if (activeCropBounds) {
      point.x += activeCropBounds.x;
      point.y += activeCropBounds.y;
    }
    return point;
  }

  const zoomPercent = $derived(Math.round(viewportScale * 100));

  let viewportRef = $state<HTMLElement | null>(null);
  let viewportWidth = $state(0);
  let viewportHeight = $state(0);
  let initialFitDone = false;

  const fitScale = $derived.by(() => {
    if (viewportWidth === 0 || viewportHeight === 0) return 1;
    if (imageWidth === 0 || imageHeight === 0) return 1;
    return Math.min(viewportWidth / imageWidth, viewportHeight / imageHeight, 1);
  });

  const isFitToWindow = $derived(Math.abs(viewportScale - fitScale) < 0.0001);

  $effect(() => {
    onFitToWindowChange?.(isFitToWindow);
  });

  function callFitToWindow(): void {
    const element = viewportRef;
    if (!element || element.clientWidth === 0 || element.clientHeight === 0) {
      return;
    }
    viewport.fitToWindow(element.clientWidth, element.clientHeight);
  }

  const ZOOM_STEP = 1.25;

  export function zoomIn(): void {
    viewport.setZoom(viewport.scale.value * ZOOM_STEP);
  }

  export function zoomOut(): void {
    viewport.setZoom(viewport.scale.value / ZOOM_STEP);
  }

  export function fitToWindow(): void {
    callFitToWindow();
  }

  export function applyPendingCrop(): void {
    cropOverlayRef?.applyPendingCrop();
  }

  export function cancelPendingCrop(): void {
    cropOverlayRef?.cancelPendingCrop();
  }

  $effect(() => {
    const element = viewportRef;
    if (!element) {
      return;
    }

    const resizeObserver = new ResizeObserver(() => {
      viewportWidth = element.clientWidth;
      viewportHeight = element.clientHeight;

      if (!initialFitDone) {
        initialFitDone = true;
        callFitToWindow();
      }
    });

    resizeObserver.observe(element);
    viewportWidth = element.clientWidth;
    viewportHeight = element.clientHeight;
    callFitToWindow();
    initialFitDone = true;

    return () => {
      resizeObserver.disconnect();
    };
  });

  $effect(() => {
    const imageUrl = $activeTab?.imageUrl;
    void imageUrl;
    initialFitDone = false;
    void tick().then(callFitToWindow);
  });

  const cropKey = $derived.by(() => {
    if (!activeCropBounds) {
      return "";
    }

    return `${activeCropBounds.x}:${activeCropBounds.y}:${activeCropBounds.width}:${activeCropBounds.height}`;
  });

  $effect(() => {
    cropKey;
    void tick().then(callFitToWindow);
  });

  function onImageLoad(): void {
    void tick().then(callFitToWindow);
  }

  $effect(() => {
    const tab = $activeTab;
    if (!tab) {
      return;
    }

    return tab.drawingState.strokes.subscribe(() => {
      redactionCanvasRef?.renderAll();
    });
  });

  const ZOOM_SPEED_BASE = 0.0008;

  function onWheel(event: WheelEvent): void {
    if (!event.metaKey && !event.ctrlKey) {
      return;
    }

    event.preventDefault();

    const rect = viewportRef?.getBoundingClientRect();
    if (!rect) {
      return;
    }

    const cursorX = event.clientX - rect.left;
    const cursorY = event.clientY - rect.top;
    const imagePoint = viewport.screenToImage(cursorX, cursorY);

    const slowThreshold = 0.25;
    const currentScale = viewport.scale.value;
    const damping =
      currentScale < slowThreshold
        ? Math.pow(currentScale / slowThreshold, 2)
        : 1;
    const speed = ZOOM_SPEED_BASE * $zoomSensitivity * damping;
    const factor = Math.pow(2, -event.deltaY * speed);

    viewport.setZoom(viewport.scale.value * factor);
    viewport.panX.value = cursorX - imagePoint.x * viewport.scale.value;
    viewport.panY.value = cursorY - imagePoint.y * viewport.scale.value;
  }

  let isPanning = false;
  let panStartX = 0;
  let panStartY = 0;
  let panStartPanX = 0;
  let panStartPanY = 0;

  function onViewportPointerDown(event: PointerEvent): void {
    if (event.button !== 1) {
      return;
    }

    event.preventDefault();
    isPanning = true;
    panStartX = event.clientX;
    panStartY = event.clientY;
    panStartPanX = viewport.panX.value;
    panStartPanY = viewport.panY.value;
    (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
  }

  function onViewportPointerMove(event: PointerEvent): void {
    if (!isPanning) {
      return;
    }

    viewport.panX.value = panStartPanX + (event.clientX - panStartX);
    viewport.panY.value = panStartPanY + (event.clientY - panStartY);
  }

  function onViewportPointerUp(event: PointerEvent): void {
    if (!isPanning) {
      return;
    }

    isPanning = false;
    (event.currentTarget as HTMLElement).releasePointerCapture(event.pointerId);
  }
</script>

<div
  bind:this={viewportRef}
  class="canvas-viewport"
  onwheel={onWheel}
  onpointerdown={onViewportPointerDown}
  onpointermove={onViewportPointerMove}
  onpointerup={onViewportPointerUp}
>
  {#if hasImage && $activeTab}
    <div
      class="canvas-viewport__layers"
      style:transform={viewportTransformStyle}
      style:width={`${imageWidth}px`}
      style:height={`${imageHeight}px`}
      style:cursor={layersCursor ?? null}
      style:overflow={activeCropBounds ? "hidden" : null}
    >
      <div
        class="canvas-viewport__crop-content"
        style:width={`${$activeTab.imageWidth}px`}
        style:height={`${$activeTab.imageHeight}px`}
        style:transform={cropContentTransform ?? null}
      >
        <img
          src={$activeTab.imageUrl!}
          class="canvas-viewport__base-image"
          alt="Clipboard image"
          draggable="false"
          onload={onImageLoad}
        />

        <FreehandCanvas
          bind:this={freehandCanvasRef}
          drawingState={$activeTab.drawingState}
          imageWidth={$activeTab.imageWidth}
          imageHeight={$activeTab.imageHeight}
          undoRedoPush={(command) => $activeTab!.undoRedo.push(command)}
          {screenToImage}
        />

        <RedactionCanvas
          bind:this={redactionCanvasRef}
          redactionState={$activeTab.redactionState}
          imageWidth={$activeTab.imageWidth}
          imageHeight={$activeTab.imageHeight}
          baseImageUrl={$activeTab.imageUrl!}
          freehandCanvas={freehandCanvasEl}
        />

        {#if annotationStore}
          <SvgAnnotationLayer
            annotations={annotationsValue}
            imageWidth={$activeTab.imageWidth}
            imageHeight={$activeTab.imageHeight}
            on:start-text-editing={(event) => onStartTextEditing(event.detail)}
            on:resize-text={(event) =>
              onTextLockWidth(
                event.detail.annotationId,
                event.detail.width,
                event.detail.newX,
              )}
            on:update-annotation={(event) =>
              onUpdateAnnotation(event.detail.annotationId, event.detail.patch)}
            on:commit-annotation-update={(event) =>
              onCommitAnnotationUpdate(
                event.detail.annotationId,
                event.detail.before,
                event.detail.after,
              )}
          />
        {/if}

        <div
          class="canvas-viewport__interaction-overlay"
          style:pointer-events={overlayPointerEvents}
          style:cursor={overlayCursor}
          onpointerdown={onOverlayPointerDown}
          onpointermove={onOverlayPointerMove}
          onpointerup={onOverlayPointerUp}
        ></div>

        {#if previewRect || previewLine}
          <svg
            class="canvas-viewport__preview-svg"
            viewBox={`0 0 ${$activeTab.imageWidth} ${$activeTab.imageHeight}`}
          >
            {#if previewRect && $activeTool === "rect"}
              <rect
                x={previewRect.x}
                y={previewRect.y}
                width={previewRect.width}
                height={previewRect.height}
                fill="none"
                stroke="#D14D41"
                stroke-width="2"
                stroke-dasharray="6 3"
                opacity="0.7"
              />
            {/if}

            {#if previewRect && $activeTool === "ellipse"}
              <ellipse
                cx={previewRect.x + previewRect.width / 2}
                cy={previewRect.y + previewRect.height / 2}
                rx={previewRect.width / 2}
                ry={previewRect.height / 2}
                fill="none"
                stroke="#4385BE"
                stroke-width="2"
                stroke-dasharray="6 3"
                opacity="0.7"
              />
            {/if}

            {#if previewRect && $activeTool === "redact"}
              <rect
                x={previewRect.x}
                y={previewRect.y}
                width={previewRect.width}
                height={previewRect.height}
                fill="rgba(0,0,0,0.3)"
                stroke="#000"
                stroke-width="1"
                stroke-dasharray="4 2"
              />
            {/if}

            {#if previewLine}
              <line
                x1={previewLine.x1}
                y1={previewLine.y1}
                x2={previewLine.x2}
                y2={previewLine.y2}
                stroke="#D14D41"
                stroke-width="2"
                stroke-dasharray="6 3"
                opacity="0.7"
              />
            {/if}
          </svg>
        {/if}

        {#if editingTextAnnotation}
          <TextEditor
            annotation={editingTextAnnotation}
            viewportScale={viewportScale}
            on:commit={(event) =>
              onTextCommit(
                event.detail.annotationId,
                event.detail.newHtml,
                event.detail.width,
                event.detail.height,
              )}
            on:cancel={() => onTextCancel()}
            on:delete={(event) => onTextDelete(event.detail)}
            on:resize={(event) =>
              onTextResize(
                event.detail.annotationId,
                event.detail.width,
                event.detail.height,
              )}
            on:lock-width={(event) =>
              onTextLockWidth(event.detail.annotationId, event.detail.width)}
          />
        {/if}
      </div>

      {#if $activeTool === "crop"}
        <CropOverlay
          bind:this={cropOverlayRef}
          imageWidth={$activeTab.imageWidth}
          imageHeight={$activeTab.imageHeight}
          {screenToImage}
          aspectRatio={cropAspectRatio}
          on:confirm={(event) => onCropConfirm(event.detail)}
          on:cancel={onCropCancel}
          on:update:pending={(event) => onCropPendingUpdate(event.detail)}
        />
      {/if}
    </div>

    <ContextualPanel />

    <button
      class="canvas-viewport__zoom-badge"
      aria-live="polite"
      title="Reset zoom to fit window"
      onclick={callFitToWindow}
    >
      {zoomPercent}%
    </button>
  {:else}
    <EmptyClipboard />
  {/if}
</div>

<style>
  .canvas-viewport {
    flex: 1;
    overflow: hidden;
    position: relative;
    background: var(--surface-canvas);
  }

  .canvas-viewport__layers {
    position: absolute;
    top: 0;
    left: 0;
    transform-origin: 0 0;
    will-change: transform;
  }

  .canvas-viewport__crop-content {
    position: relative;
  }

  .canvas-viewport__base-image {
    display: block;
    width: 100%;
    height: 100%;
    user-select: none;
    -webkit-user-drag: none;
  }

  .canvas-viewport__interaction-overlay {
    position: absolute;
    top: 0;
    left: 0;
    width: 100%;
    height: 100%;
    z-index: 5;
    touch-action: none;
  }

  .canvas-viewport__preview-svg {
    position: absolute;
    top: 0;
    left: 0;
    width: 100%;
    height: 100%;
    z-index: 6;
    pointer-events: none;
    overflow: visible;
  }

  .canvas-viewport__zoom-badge {
    position: absolute;
    bottom: 8px;
    right: 8px;
    padding: 2px 8px;
    font-size: 11px;
    font-variant-numeric: tabular-nums;
    color: var(--text-secondary);
    background: var(--surface-elevated);
    border: 1px solid var(--border-subtle);
    border-radius: 4px;
    cursor: pointer;
    user-select: none;
    transition: background 0.15s;
  }

  .canvas-viewport__zoom-badge:hover {
    background: var(--surface-panel);
    color: var(--text-primary);
  }
</style>
