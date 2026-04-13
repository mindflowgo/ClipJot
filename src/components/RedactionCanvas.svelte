<script lang="ts">
  import { onMount, onDestroy } from "svelte";
  import type { RedactionState } from "../composables/useRedaction";
  import { renderRedactionRegion } from "../composables/useRedaction";
  import type { RedactionRegion } from "../types/redaction";

  const {
    redactionState,
    imageWidth,
    imageHeight,
    baseImageUrl,
    freehandCanvas,
  } = $props<{
    redactionState: RedactionState;
    imageWidth: number;
    imageHeight: number;
    baseImageUrl: string;
    /** Optional freehand canvas element to composite before redaction */
    freehandCanvas?: HTMLCanvasElement | null;
  }>();

  let canvasRef: HTMLCanvasElement | null = $state(null);
  let ctx: CanvasRenderingContext2D | null = null;
  let baseImage: HTMLImageElement | null = null;

  /** Hidden working canvas used to accumulate base + freehand + prior redactions */
  let workCanvas: HTMLCanvasElement | null = null;
  let workCtx: CanvasRenderingContext2D | null = null;

  let canvasReady = $state(false);
  const regionsStore = $derived(redactionState.regions);
  let regionsValue = $state<RedactionRegion[]>([]);

  $effect(() => {
    const store = regionsStore;
    regionsValue = store.value;

    const unsub = store.subscribe((value: RedactionRegion[]) => {
      regionsValue = value;
    });
    return unsub;
  });

  onMount(() => {
    if (!canvasRef) return;

    canvasRef.width = imageWidth;
    canvasRef.height = imageHeight;
    ctx = canvasRef.getContext("2d");

    // Create working canvas for accumulation
    workCanvas = document.createElement("canvas");
    workCanvas.width = imageWidth;
    workCanvas.height = imageHeight;
    workCtx = workCanvas.getContext("2d");
    canvasReady = true;

    void (async () => {
      await loadBaseImage();
      renderAll();
    })();
  });

  onDestroy(() => {
    baseImage = null;
    workCtx = null;
    workCanvas = null;
  });

  /** Load the base image element for compositing. */
  async function loadBaseImage(): Promise<void> {
    baseImage = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Failed to load base image"));
      el.src = baseImageUrl;
    });
  }

  /**
   * Build a working canvas with base image + freehand drawings composited,
   * then apply each redaction region sequentially so they stack correctly.
   * Finally, copy only the redacted areas to the visible output canvas.
   */
  export function renderAll(): void {
    if (!ctx || !workCtx || !baseImage) return;
    const w = imageWidth;
    const h = imageHeight;

    // 1. Composite base image + freehand into working canvas
    workCtx.clearRect(0, 0, w, h);
    workCtx.drawImage(baseImage, 0, 0);
    if (freehandCanvas) {
      workCtx.drawImage(freehandCanvas, 0, 0);
    }

    // 2. Apply each redaction to the working canvas (reads from + writes to itself)
    const regions = regionsValue;
    for (const region of regions) {
      renderRedactionRegion(workCtx, region, workCtx);
    }

    // 3. Copy only the redacted areas to the visible output canvas
    ctx.clearRect(0, 0, w, h);
    for (const region of regions) {
      if (region.width <= 0 || region.height <= 0) continue;
      ctx.drawImage(
        workCtx.canvas,
        region.x,
        region.y,
        region.width,
        region.height,
        region.x,
        region.y,
        region.width,
        region.height,
      );
    }
  }

  // Resize canvases when image dimensions change (e.g., switching tabs)
  $effect(() => {
    if (!canvasReady) return;
    const w = imageWidth;
    const h = imageHeight;
    if (!canvasRef || !ctx) return;
    canvasRef.width = w;
    canvasRef.height = h;
    if (workCanvas && workCtx) {
      workCanvas.width = w;
      workCanvas.height = h;
    }
    void (async () => {
      await loadBaseImage();
      renderAll();
    })();
  });

  // Re-render when regions change (add/remove/mutate via undo/redo)
  $effect(() => {
    regionsValue;
    renderAll();
  });

  // Re-render if the base image URL changes
  $effect(() => {
    baseImageUrl;
    if (!canvasReady) return;
    void (async () => {
      await loadBaseImage();
      renderAll();
    })();
  });

  // Re-render when freehand canvas content changes (detected via the prop reference)
  $effect(() => {
    freehandCanvas;
    if (!canvasReady) return;
    renderAll();
  });
</script>

<canvas
  bind:this={canvasRef}
  class="redaction-canvas"
></canvas>

<style>
  .redaction-canvas {
    position: absolute;
    top: 0;
    left: 0;
    width: 100%;
    height: 100%;
    pointer-events: none;
    z-index: 3;
  }
</style>
