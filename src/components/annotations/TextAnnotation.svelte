<script lang="ts">
  import type { TextAnnotation } from "../../types/annotations";

  type Props = {
    annotation: TextAnnotation;
    isEditing: boolean;
    onSelect?: (id: string, additive: boolean) => void;
    onStartEditing?: (id: string) => void;
  };

  let { annotation, isEditing, onSelect, onStartEditing }: Props = $props();

  function onPointerDown(e: PointerEvent): void {
    e.stopPropagation();
    onSelect?.(annotation.id, e.shiftKey || e.metaKey);
  }

  function onDoubleClick(e: MouseEvent): void {
    e.stopPropagation();
    onStartEditing?.(annotation.id);
  }
</script>

<g
  class="text-annotation"
  data-annotation-id={annotation.id}
  role="presentation"
  onpointerdown={onPointerDown}
  ondblclick={onDoubleClick}
>
  <!--
    Hit area — always present for pointer events.
    Dashed frame only visible while editing (the TextEditor overlay draws
    its own border) or when the annotation has no content yet.
  -->
  <rect
    x={annotation.x}
    y={annotation.y}
    width={annotation.width}
    height={annotation.height}
    fill={annotation.fill ? annotation.fillColor : "transparent"}
    stroke={isEditing || !annotation.htmlContent ? "#B7B5AC" : "none"}
    stroke-width="1"
    stroke-dasharray="4 3"
    class="text-hit-area"
  />

  <!-- Display-only foreignObject for text preview (hidden while editing) -->
  {#if !isEditing && annotation.htmlContent}
    <foreignObject
      x={annotation.x}
      y={annotation.y}
      width={annotation.width}
      height={annotation.height}
      style={`overflow: ${annotation.fixedWidth ? "hidden" : "visible"};`}
    >
      <div
        xmlns="http://www.w3.org/1999/xhtml"
        class="text-preview"
        style={`font-family: ${annotation.fontFamily}; font-size: ${annotation.fontSize}px; color: ${annotation.strokeColor}; pointer-events: none; user-select: none; padding: 4px; box-sizing: border-box; white-space: pre-wrap; line-height: 1.4;`}
      >
        {@html annotation.htmlContent}
      </div>
    </foreignObject>
  {/if}
</g>

<style>
  .text-hit-area {
    pointer-events: fill;
    cursor: text;
  }
</style>
