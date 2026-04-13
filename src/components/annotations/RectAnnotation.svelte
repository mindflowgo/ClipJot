<script lang="ts">
  import type { RectAnnotation } from "../../types/annotations";

  type Props = {
    annotation: RectAnnotation;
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
  class="rect-annotation"
  data-annotation-id={annotation.id}
  role="presentation"
  onpointerdown={onPointerDown}
>
  <!-- Invisible wide hit area for easier selection -->
  <rect
    x={annotation.x - HIT_AREA_WIDTH / 2}
    y={annotation.y - HIT_AREA_WIDTH / 2}
    width={annotation.width + HIT_AREA_WIDTH}
    height={annotation.height + HIT_AREA_WIDTH}
    fill="transparent"
    stroke="transparent"
    stroke-width={HIT_AREA_WIDTH}
    class="rect-hit-area"
  />

  <!-- Visible rectangle -->
  <rect
    x={annotation.x}
    y={annotation.y}
    width={annotation.width}
    height={annotation.height}
    stroke={annotation.strokeColor}
    stroke-width={annotation.strokeWidth}
    fill={annotation.fill ? annotation.fillColor : "none"}
    fill-opacity={annotation.fill ? annotation.fillOpacity : undefined}
  />
</g>

<style>
  .rect-hit-area {
    pointer-events: fill;
    cursor: pointer;
  }
</style>
