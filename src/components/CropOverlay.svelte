<script lang="ts">
  import { createEventDispatcher, onMount, onDestroy } from "svelte";
  import type { CropBounds } from "../types/crop";
  import type { AspectRatioPreset } from "../types/tools";
  import { resolveAspectRatio, constrainToRatio } from "../utils/cropRatio";
  import {
    disableNativeSelection,
    restoreNativeSelection,
  } from "../lib/selectionGuard";

  type HandleId =
    | "nw"
    | "n"
    | "ne"
    | "e"
    | "se"
    | "s"
    | "sw"
    | "w";

  const { imageWidth, imageHeight, screenToImage, aspectRatio } = $props<{
    imageWidth: number;
    imageHeight: number;
    screenToImage: (sx: number, sy: number) => { x: number; y: number };
    aspectRatio: AspectRatioPreset;
  }>();

  const dispatch = createEventDispatcher<{
    confirm: CropBounds;
    cancel: void;
    "update:pending": CropBounds | null;
  }>();

  /** The pending crop region the user is drawing/adjusting */
  let pending = $state<CropBounds | null>(null);

  /** Resolved numeric ratio (null = free) */
  const numericRatio = $derived(
    resolveAspectRatio(aspectRatio, imageWidth, imageHeight),
  );

  /** Whether edge handles should be shown (disabled under locked ratio) */
  const showEdgeHandles = $derived(numericRatio === null);

  // Emit pending updates (skip initial null)
  let pendingInitialized = false;
  $effect(() => {
    const value = pending;
    if (!pendingInitialized) {
      pendingInitialized = true;
      return;
    }
    dispatch("update:pending", value ? { ...value } : null);
  });

  // Re-adjust pending region when aspect ratio changes
  $effect(() => {
    const ratio = numericRatio;
    if (!pending || ratio === null) return;
    const b = pending;
    const centerX = b.x + b.width / 2;
    const centerY = b.y + b.height / 2;
    const constrained = constrainToRatio(b.width, b.height, ratio);
    const newX = Math.max(
      0,
      Math.min(centerX - constrained.width / 2, imageWidth - constrained.width),
    );
    const newY = Math.max(
      0,
      Math.min(centerY - constrained.height / 2, imageHeight - constrained.height),
    );
    pending = {
      x: newX,
      y: newY,
      width: constrained.width,
      height: constrained.height,
    };
  });

  // ── Drag state (non-reactive, no rendering cost) ───────────────────────────

  let isDragging = false;
  let dragType: "draw" | HandleId = "draw";
  let dragOriginX = 0;
  let dragOriginY = 0;
  let dragStartBounds: CropBounds | null = null;
  let viewportEl: HTMLElement | null = null;
  let rootRef: HTMLElement | null = $state(null);

  // ── Coordinate conversion ──────────────────────────────────────────────────

  function pointerToImage(e: PointerEvent): { x: number; y: number } | null {
    const rect = viewportEl?.getBoundingClientRect();
    if (!rect) return null;
    return screenToImage(e.clientX - rect.left, e.clientY - rect.top);
  }

  // ── Draw: click-and-drag to define crop region ─────────────────────────────

  const MIN_DRAG_SIZE = 5;

  function onPointerDown(e: PointerEvent): void {
    if (e.button !== 0) return;
    e.preventDefault();

    viewportEl =
      rootRef?.closest<HTMLElement>(".canvas-viewport") ?? null;

    const pt = pointerToImage(e);
    if (!pt) return;

    isDragging = true;
    dragType = "draw";
    dragOriginX = pt.x;
    dragOriginY = pt.y;
    dragStartBounds = null;

    pending = null;
    disableNativeSelection();
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
  }

  function onPointerMove(e: PointerEvent): void {
    if (!isDragging) return;
    e.preventDefault();

    const pt = pointerToImage(e);
    if (!pt) return;

    if (dragType === "draw") {
      const x = Math.max(0, Math.min(pt.x, imageWidth));
      const y = Math.max(0, Math.min(pt.y, imageHeight));

      let width = Math.abs(x - dragOriginX);
      let height = Math.abs(y - dragOriginY);

      // Apply aspect ratio constraint
      const ratio = numericRatio;
      if (ratio !== null) {
        const constrained = constrainToRatio(width, height, ratio);
        width = constrained.width;
        height = constrained.height;
      }

      const left = x < dragOriginX ? dragOriginX - width : dragOriginX;
      const top = y < dragOriginY ? dragOriginY - height : dragOriginY;

      // Clamp to image bounds
      const clampedLeft = Math.max(0, Math.min(left, imageWidth - width));
      const clampedTop = Math.max(0, Math.min(top, imageHeight - height));

      pending = {
        x: clampedLeft,
        y: clampedTop,
        width,
        height,
      };
    } else {
      resizeWithHandle(dragType, pt);
    }
  }

  function onPointerUp(e: PointerEvent): void {
    if (!isDragging) return;
    isDragging = false;
    restorePointerCapture(e);
    restoreNativeSelection();

    if (
      dragType === "draw" &&
      pending &&
      (pending.width < MIN_DRAG_SIZE ||
        pending.height < MIN_DRAG_SIZE)
    ) {
      pending = null;
    }
  }

  // ── Handle resize ──────────────────────────────────────────────────────────

  function onHandlePointerDown(e: PointerEvent, handle: HandleId): void {
    if (e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();

    viewportEl =
      rootRef?.closest<HTMLElement>(".canvas-viewport") ?? null;

    const pt = pointerToImage(e);
    if (!pt || !pending) return;

    isDragging = true;
    dragType = handle;
    dragOriginX = pt.x;
    dragOriginY = pt.y;
    dragStartBounds = { ...pending };
    disableNativeSelection();
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
  }

  function onPointerCancel(e: PointerEvent): void {
    if (!isDragging) return;
    isDragging = false;
    restorePointerCapture(e);
    restoreNativeSelection();
  }

  function restorePointerCapture(e: PointerEvent): void {
    const target = e.target;
    if (!(target instanceof HTMLElement)) {
      return;
    }

    if (target.hasPointerCapture(e.pointerId)) {
      target.releasePointerCapture(e.pointerId);
    }
  }

  function resizeWithHandle(
    handle: HandleId,
    pt: { x: number; y: number },
  ): void {
    if (!dragStartBounds) return;

    const b = { ...dragStartBounds };
    const clampX = Math.max(0, Math.min(pt.x, imageWidth));
    const clampY = Math.max(0, Math.min(pt.y, imageHeight));
    const ratio = numericRatio;

    if (ratio !== null) {
      // Corner handles only — resize proportionally
      const isLeft = handle === "nw" || handle === "sw";
      const isTop = handle === "nw" || handle === "ne";
      const isRight = handle === "ne" || handle === "se";

      if (isRight || isLeft) {
        let newWidth: number;
        if (isRight) {
          newWidth = Math.max(MIN_DRAG_SIZE, clampX - b.x);
        } else {
          const right = b.x + b.width;
          newWidth = Math.max(MIN_DRAG_SIZE, right - clampX);
        }
        const newHeight = newWidth / ratio;

        if (isLeft) b.x = b.x + b.width - newWidth;
        if (isTop) b.y = b.y + b.height - newHeight;

        b.width = newWidth;
        b.height = newHeight;
      }
    } else {
      // Free-form resize
      if (handle === "w" || handle === "nw" || handle === "sw") {
        const right = b.x + b.width;
        const newX = Math.min(clampX, right - MIN_DRAG_SIZE);
        b.width = right - newX;
        b.x = newX;
      }
      if (handle === "e" || handle === "ne" || handle === "se") {
        const newRight = Math.max(clampX, b.x + MIN_DRAG_SIZE);
        b.width = newRight - b.x;
      }

      if (handle === "n" || handle === "nw" || handle === "ne") {
        const bottom = b.y + b.height;
        const newY = Math.min(clampY, bottom - MIN_DRAG_SIZE);
        b.height = bottom - newY;
        b.y = newY;
      }
      if (handle === "s" || handle === "sw" || handle === "se") {
        const newBottom = Math.max(clampY, b.y + MIN_DRAG_SIZE);
        b.height = newBottom - b.y;
      }
    }

    pending = b;
  }

  // ── Confirm / cancel ───────────────────────────────────────────────────────

  function confirmCrop(): void {
    if (!pending) return;

    const bounds: CropBounds = {
      x: Math.round(pending.x),
      y: Math.round(pending.y),
      width: Math.round(pending.width),
      height: Math.round(pending.height),
    };

    dispatch("confirm", bounds);
    pending = null;
  }

  function cancelCrop(): void {
    pending = null;
    dispatch("cancel");
  }

  function onKeyDown(e: KeyboardEvent): void {
    if (e.key === "Enter" && pending) {
      e.preventDefault();
      confirmCrop();
    } else if (e.key === "Escape") {
      e.preventDefault();
      cancelCrop();
    }
  }

  export function applyPendingCrop(): void {
    confirmCrop();
  }

  export function cancelPendingCrop(): void {
    cancelCrop();
  }

  onMount(() => {
    window.addEventListener("keydown", onKeyDown);
  });

  onDestroy(() => {
    window.removeEventListener("keydown", onKeyDown);
    restoreNativeSelection();
  });

  // ── Handle positions (image-space) ─────────────────────────────────────────

  const HANDLE_SIZE = 8;

  interface HandleDef {
    id: HandleId;
    cursor: string;
    isEdge: boolean;
    cx: (b: CropBounds) => number;
    cy: (b: CropBounds) => number;
  }

  const handleDefs: HandleDef[] = [
    { id: "nw", cursor: "nwse-resize", isEdge: false, cx: (b) => b.x, cy: (b) => b.y },
    {
      id: "n",
      cursor: "ns-resize",
      isEdge: true,
      cx: (b) => b.x + b.width / 2,
      cy: (b) => b.y,
    },
    {
      id: "ne",
      cursor: "nesw-resize",
      isEdge: false,
      cx: (b) => b.x + b.width,
      cy: (b) => b.y,
    },
    {
      id: "e",
      cursor: "ew-resize",
      isEdge: true,
      cx: (b) => b.x + b.width,
      cy: (b) => b.y + b.height / 2,
    },
    {
      id: "se",
      cursor: "nwse-resize",
      isEdge: false,
      cx: (b) => b.x + b.width,
      cy: (b) => b.y + b.height,
    },
    {
      id: "s",
      cursor: "ns-resize",
      isEdge: true,
      cx: (b) => b.x + b.width / 2,
      cy: (b) => b.y + b.height,
    },
    {
      id: "sw",
      cursor: "nesw-resize",
      isEdge: false,
      cx: (b) => b.x,
      cy: (b) => b.y + b.height,
    },
    {
      id: "w",
      cursor: "ew-resize",
      isEdge: true,
      cx: (b) => b.x,
      cy: (b) => b.y + b.height / 2,
    },
  ];

  const visibleHandles = $derived(
    showEdgeHandles ? handleDefs : handleDefs.filter((h) => !h.isEdge),
  );
</script>

<div
  bind:this={rootRef}
  class="crop-overlay"
  style={`width: ${imageWidth}px; height: ${imageHeight}px;`}
  onpointerdown={onPointerDown}
  onpointermove={onPointerMove}
  onpointerup={onPointerUp}
  onpointercancel={onPointerCancel}
>
  {#if pending}
    <!-- Top dim region -->
    <div
      class="crop-overlay__dim"
      style={`top: 0; left: 0; width: ${imageWidth}px; height: ${pending.y}px;`}
    ></div>
    <!-- Bottom dim region -->
    <div
      class="crop-overlay__dim"
      style={`top: ${pending.y + pending.height}px; left: 0; width: ${imageWidth}px; height: ${
        imageHeight - pending.y - pending.height
      }px;`}
    ></div>
    <!-- Left dim region -->
    <div
      class="crop-overlay__dim"
      style={`top: ${pending.y}px; left: 0; width: ${pending.x}px; height: ${pending.height}px;`}
    ></div>
    <!-- Right dim region -->
    <div
      class="crop-overlay__dim"
      style={`top: ${pending.y}px; left: ${pending.x + pending.width}px; width: ${
        imageWidth - pending.x - pending.width
      }px; height: ${pending.height}px;`}
    ></div>

    <!-- Selection border -->
    <div
      class="crop-overlay__selection"
      style={`top: ${pending.y}px; left: ${pending.x}px; width: ${pending.width}px; height: ${pending.height}px;`}
    ></div>

    <!-- Resize handles -->
    {#each visibleHandles as h (h.id)}
      <div
        class="crop-overlay__handle"
        style={`left: ${h.cx(pending) - HANDLE_SIZE / 2}px; top: ${
          h.cy(pending) - HANDLE_SIZE / 2
        }px; width: ${HANDLE_SIZE}px; height: ${HANDLE_SIZE}px; cursor: ${h.cursor};`}
        onpointerdown={(e) => onHandlePointerDown(e, h.id)}
        onpointermove={onPointerMove}
        onpointerup={onPointerUp}
        onpointercancel={onPointerCancel}
      ></div>
    {/each}
  {/if}
</div>

<style>
  .crop-overlay {
    position: absolute;
    top: 0;
    left: 0;
    z-index: 20;
    touch-action: none;
    cursor: crosshair;
  }

  .crop-overlay__dim {
    position: absolute;
    background: var(--overlay-dim);
    pointer-events: none;
  }

  .crop-overlay__selection {
    position: absolute;
    border: 2px dashed var(--border-accent);
    pointer-events: none;
    box-sizing: border-box;
  }

  .crop-overlay__handle {
    position: absolute;
    background: var(--interactive-default);
    border: 1px solid var(--text-inverse);
    border-radius: 2px;
    pointer-events: auto;
    z-index: 21;
  }
</style>
