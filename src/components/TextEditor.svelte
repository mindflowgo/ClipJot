<script lang="ts">
  import { createEventDispatcher, onMount, onDestroy, tick } from "svelte";
  import type { TextAnnotation } from "../types/annotations";
  import { sanitizeHtml } from "../composables/useTextEditing";
  import {
    disableNativeSelection,
    restoreNativeSelection,
  } from "../lib/selectionGuard";

  const { annotation, viewportScale } = $props<{
    annotation: TextAnnotation;
    /** Current viewport zoom scale (screen pixels per image pixel) */
    viewportScale: number;
  }>();

  const dispatch = createEventDispatcher<{
    commit: {
      annotationId: string;
      newHtml: string;
      width: number;
      height: number;
    };
    cancel: string;
    delete: string;
    resize: {
      annotationId: string;
      width: number;
      height: number;
    };
    "lock-width": {
      annotationId: string;
      width: number;
    };
  }>();

  let editorRef: HTMLDivElement | null = $state(null);
  let syncedAnnotationId = $state(annotation?.id ?? "");
  let lastPropHtml = $state(annotation?.htmlContent ?? "");

  /**
   * Guard against the first blur that fires during the pointer event cycle
   * that created this editor. Without this, the browser pulls focus back
   * to the overlay after the click completes, triggering blur → empty text
   * → auto-delete before the user can type anything.
   */
  let settlementComplete = false;

  /** Whether the user is currently dragging a resize handle */
  let isResizing = false;

  onMount(() => {
    void (async () => {
      await tick();
      if (editorRef) {
        editorRef.innerHTML = annotation?.htmlContent ?? "";
      }
      syncedAnnotationId = annotation?.id ?? "";
      lastPropHtml = annotation?.htmlContent ?? "";
      // Use setTimeout(0) to push focus to the end of the macrotask queue,
      // *after* the full pointer-event cycle (pointerdown → pointerup → click)
      // that created this editor has finished.  requestAnimationFrame fires
      // on paint timing and can run before that cycle settles, which lets the
      // browser yank focus away from the contenteditable.
      setTimeout(() => {
        if (editorRef) {
          editorRef.focus();
          // Place cursor at end of existing content
          const selection = window.getSelection();
          if (selection) {
            selection.selectAllChildren(editorRef);
            selection.collapseToEnd();
          }
        }
        // Allow blur to take effect only after focus is established
        requestAnimationFrame(() => {
          settlementComplete = true;
        });
      }, 0);
    })();
  });

  // Update content if annotation changes externally
  $effect(() => {
    const annotationId = annotation?.id ?? "";
    const newContent = annotation?.htmlContent ?? "";
    const annotationChanged = annotationId !== syncedAnnotationId;
    const htmlChangedExternally = newContent !== lastPropHtml;

    if (editorRef && (annotationChanged || htmlChangedExternally)) {
      editorRef.innerHTML = newContent;
    }

    syncedAnnotationId = annotationId;
    lastPropHtml = newContent;
  });

  function onBlur(): void {
    if (!editorRef) return;

    // Ignore blur caused by clicking a resize handle
    if (isResizing) {
      requestAnimationFrame(() => editorRef?.focus());
      return;
    }

    // Ignore the spurious blur caused by the creation click cycle settling
    if (!settlementComplete) {
      // Re-focus after the event cycle completes
      requestAnimationFrame(() => editorRef?.focus());
      return;
    }

    const html = sanitizeHtml(editorRef.innerHTML);

    // Strip tags and check if there's any actual text content
    const textOnly = html.replace(/<[^>]*>/g, "").trim();
    if (!textOnly) {
      // Empty text on blur → auto-delete annotation
      dispatch("delete", annotation.id);
      return;
    }

    // When fixedWidth, preserve the user-set width; otherwise measure content
    const measuredWidth = annotation.fixedWidth
      ? annotation.width
      : Math.ceil(editorRef.scrollWidth);
    const measuredHeight = Math.ceil(editorRef.scrollHeight);

    dispatch("commit", {
      annotationId: annotation.id,
      newHtml: html,
      width: measuredWidth,
      height: measuredHeight,
    });
  }

  function onKeydown(e: KeyboardEvent): void {
    if (e.key === "Escape") {
      e.preventDefault();
      dispatch("cancel", annotation.id);
      return;
    }

    // Bold
    if ((e.metaKey || e.ctrlKey) && e.key === "b") {
      e.preventDefault();
      document.execCommand("bold");
      return;
    }

    // Italic
    if ((e.metaKey || e.ctrlKey) && e.key === "i") {
      e.preventDefault();
      document.execCommand("italic");
      return;
    }

    // Underline
    if ((e.metaKey || e.ctrlKey) && e.key === "u") {
      e.preventDefault();
      document.execCommand("underline");
      return;
    }
  }

  /** Emit live size so the SVG frame can track the editor dimensions */
  function emitResize(): void {
    if (!editorRef) return;
    // Only auto-resize when width is not locked
    if (annotation.fixedWidth) return;
    const w = Math.ceil(editorRef.scrollWidth);
    const h = Math.ceil(editorRef.scrollHeight);
    dispatch("resize", {
      annotationId: annotation.id,
      width: w,
      height: h,
    });
  }

  function onInput(): void {
    emitResize();
    // When fixedWidth, update height to match content
    if (annotation.fixedWidth && editorRef) {
      const h = Math.ceil(editorRef.scrollHeight);
      dispatch("resize", {
        annotationId: annotation.id,
        width: annotation.width,
        height: h,
      });
    }
  }

  function onPaste(e: ClipboardEvent): void {
    e.preventDefault();

    const html = e.clipboardData?.getData("text/html");
    const text = e.clipboardData?.getData("text/plain") ?? "";

    if (html) {
      // Sanitize pasted HTML — strips everything except B/I/U/BR/SPAN(font-size,color)
      const clean = sanitizeHtml(html);
      document.execCommand("insertHTML", false, clean);
    } else {
      // Plain text: insert as-is (safe — no HTML)
      document.execCommand("insertText", false, text);
    }
  }

  // ── Resize handles ──────────────────────────────────────────────────────────

  let dragStartX = 0;
  let dragStartWidth = 0;
  let dragHandle: "ml" | "mr" | null = null;

  function onHandlePointerDown(e: PointerEvent, handle: "ml" | "mr"): void {
    e.preventDefault();
    e.stopPropagation();
    disableNativeSelection();
    isResizing = true;
    dragHandle = handle;
    dragStartX = e.clientX;
    dragStartWidth = annotation.fixedWidth
      ? annotation.width
      : editorRef?.offsetWidth ?? annotation.width;

    const target = e.currentTarget as HTMLElement;
    target.setPointerCapture(e.pointerId);
    target.addEventListener("pointermove", onHandlePointerMove);
    target.addEventListener("pointerup", onHandlePointerUp);
    target.addEventListener("pointercancel", onHandlePointerUp);
  }

  function onHandlePointerMove(e: PointerEvent): void {
    e.preventDefault();
    // Convert screen-pixel delta to image-coordinate delta
    const delta = (e.clientX - dragStartX) / viewportScale;
    let newWidth: number;
    if (dragHandle === "mr") {
      newWidth = Math.max(40, dragStartWidth + delta);
    } else {
      // ml: growing left means subtracting delta
      newWidth = Math.max(40, dragStartWidth - delta);
    }
    dispatch("lock-width", {
      annotationId: annotation.id,
      width: Math.ceil(newWidth),
    });
  }

  function onHandlePointerUp(e: PointerEvent): void {
    const target = e.currentTarget as HTMLElement;
    target.removeEventListener("pointermove", onHandlePointerMove);
    target.removeEventListener("pointerup", onHandlePointerUp);
    target.removeEventListener("pointercancel", onHandlePointerUp);
    if (target.hasPointerCapture(e.pointerId)) {
      target.releasePointerCapture(e.pointerId);
    }
    dragHandle = null;
    isResizing = false;
    restoreNativeSelection();
    // Re-focus the editor after handle drag
    editorRef?.focus();
  }

  // Cleanup: commit on unmount if still focused
  onDestroy(() => {
    restoreNativeSelection();
    if (editorRef && document.activeElement === editorRef) {
      onBlur();
    }
  });
</script>

<div
  class="text-editor-wrapper"
  style={`left: ${annotation.x}px; top: ${annotation.y}px;`}
>
  <div
    bind:this={editorRef}
    class="text-editor-overlay"
    contenteditable="true"
    role="textbox"
    aria-multiline="true"
    style={`${
      annotation.fixedWidth ? `width: ${annotation.width}px;` : ""
    }${annotation.fixedWidth ? "" : "min-width: 60px;"}min-height: 1.4em;font-family: ${annotation.fontFamily};font-size: ${annotation.fontSize}px;color: ${annotation.strokeColor};background-color: ${
      annotation.fill ? annotation.fillColor : "transparent"
    };`}
    onblur={onBlur}
    oninput={onInput}
    onkeydown={onKeydown}
    onpaste={onPaste}
  ></div>
  <!-- Left resize handle -->
  <div
    class="text-editor-handle text-editor-handle--ml"
    onpointerdown={(e) => onHandlePointerDown(e, "ml")}
  ></div>
  <!-- Right resize handle -->
  <div
    class="text-editor-handle text-editor-handle--mr"
    onpointerdown={(e) => onHandlePointerDown(e, "mr")}
  ></div>
</div>

<style>
  .text-editor-wrapper {
    position: absolute;
    z-index: 50;
    display: inline-flex;
    align-items: stretch;
  }

  .text-editor-overlay {
    padding: 4px;
    box-sizing: border-box;
    white-space: pre-wrap;
    line-height: 1.4;
    border: 1px dashed var(--interactive-focus);
    outline: none;
    cursor: text;
    caret-color: currentColor;
    overflow: visible;
    word-break: break-word;
  }

  .text-editor-handle {
    position: absolute;
    top: 0;
    width: 6px;
    height: 100%;
    cursor: ew-resize;
    /* Subtle visual indicator on hover */
    background: transparent;
    transition: background 0.1s;
  }

  .text-editor-handle:hover,
  .text-editor-handle:active {
    background: var(--interactive-focus);
    opacity: 0.3;
  }

  .text-editor-handle--ml {
    left: -4px;
  }

  .text-editor-handle--mr {
    right: -4px;
  }
</style>
