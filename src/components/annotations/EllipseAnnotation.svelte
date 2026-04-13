<script lang="ts">
  import type { EllipseAnnotation } from "../../types/annotations";

  type Props = {
    annotation: EllipseAnnotation;
    onSelect?: (id: string, additive: boolean) => void;
  };

  let { annotation, onSelect }: Props = $props();

  const HIT_AREA_WIDTH = 16;

  /** Center point derived from x/y/width/height bounding box */
  let cx = $derived(annotation.x + annotation.width / 2);
  let cy = $derived(annotation.y + annotation.height / 2);
  let rx = $derived(annotation.width / 2);
  let ry = $derived(annotation.height / 2);

  function onPointerDown(e: PointerEvent): void {
    e.stopPropagation();
    onSelect?.(annotation.id, e.shiftKey || e.metaKey);
  }
</script>

<g
  class="ellipse-annotation"
  data-annotation-id={annotation.id}
  role="presentation"
  onpointerdown={onPointerDown}
>
  <!-- Invisible wide hit area for easier selection -->
  <ellipse
    cx={cx}
    cy={cy}
    rx={rx + HIT_AREA_WIDTH / 2}
    ry={ry + HIT_AREA_WIDTH / 2}
    fill="transparent"
    stroke="transparent"
    stroke-width={HIT_AREA_WIDTH}
    class="ellipse-hit-area"
  />

  <!-- Visible ellipse -->
  <ellipse
    cx={cx}
    cy={cy}
    rx={rx}
    ry={ry}
    stroke={annotation.strokeColor}
    stroke-width={annotation.strokeWidth}
    fill={annotation.fill ? annotation.fillColor : "none"}
    fill-opacity={annotation.fill ? annotation.fillOpacity : undefined}
  />
</g>

<style>
  .ellipse-hit-area {
    pointer-events: fill;
    cursor: pointer;
  }
</style>
