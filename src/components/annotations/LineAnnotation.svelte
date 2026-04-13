<script lang="ts">
  import type { LineAnnotation } from "../../types/annotations";

  type Props = {
    annotation: LineAnnotation;
    onSelect?: (id: string, additive: boolean) => void;
  };

  let { annotation, onSelect }: Props = $props();

  const HIT_AREA_WIDTH = 16;

  function onPointerDown(e: PointerEvent): void {
    e.stopPropagation();
    onSelect?.(annotation.id, e.shiftKey || e.metaKey);
  }
</script>

<g
  class="line-annotation"
  data-annotation-id={annotation.id}
  role="presentation"
  onpointerdown={onPointerDown}
>
  <!-- Invisible wide hit area for easier selection -->
  <line
    x1={annotation.x}
    y1={annotation.y}
    x2={annotation.endX}
    y2={annotation.endY}
    stroke="transparent"
    stroke-width={HIT_AREA_WIDTH}
    stroke-linecap="round"
    class="line-hit-area"
  />

  <!-- Visible line -->
  <line
    x1={annotation.x}
    y1={annotation.y}
    x2={annotation.endX}
    y2={annotation.endY}
    stroke={annotation.strokeColor}
    stroke-width={annotation.strokeWidth}
    stroke-linecap="round"
  />
</g>

<style>
  .line-hit-area {
    pointer-events: stroke;
    cursor: pointer;
  }
</style>
