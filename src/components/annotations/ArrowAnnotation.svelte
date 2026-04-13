<script lang="ts">
  import type { ArrowAnnotation } from "../../types/annotations";

  type Props = {
    annotation: ArrowAnnotation;
    onSelect?: (id: string, additive: boolean) => void;
  };

  let { annotation, onSelect }: Props = $props();

  function onPointerDown(e: PointerEvent): void {
    e.stopPropagation();
    onSelect?.(annotation.id, e.shiftKey || e.metaKey);
  }

  const HIT_AREA_WIDTH = 16;

  /** Arrowhead dimensions scale with stroke width for visual balance */
  let arrowheadSize = $derived.by(() => {
    const sw = annotation.strokeWidth;
    const length = Math.max(16, 10 + sw * 3);
    const width = Math.max(10, 6 + sw * 2);
    return { length, width };
  });

  /** Absolute control point (controlX/Y are relative to the midpoint) */
  let controlAbs = $derived.by(() => {
    const midX = (annotation.x + annotation.endX) / 2;
    const midY = (annotation.y + annotation.endY) / 2;
    return {
      x: midX + annotation.controlX,
      y: midY + annotation.controlY,
    };
  });

  /**
   * Tangent direction (unit vector) at the endpoint of the quadratic Bezier.
   * For a quadratic Bezier, the tangent at t=1 is the direction from the
   * control point to the endpoint.
   */
  let endTangent = $derived.by(() => {
    const { endX, endY } = annotation;
    const cp = controlAbs;
    const dx = endX - cp.x;
    const dy = endY - cp.y;
    const len = Math.sqrt(dx * dx + dy * dy);
    if (len === 0) return { ux: 1, uy: 0 };
    return { ux: dx / len, uy: dy / len };
  });

  /**
   * Quadratic Bezier path ending at the midpoint of the arrowhead body so the
   * line's round cap is hidden inside the polygon (prevents the line from
   * showing through the arrowhead tip).
   */
  let bezierPath = $derived.by(() => {
    const { x, y, endX, endY } = annotation;
    const cp = controlAbs;
    const { ux, uy } = endTangent;
    const { length: ahLength } = arrowheadSize;
    // Stop the path halfway into the arrowhead so the cap is hidden
    const stopX = endX - ux * (ahLength / 2);
    const stopY = endY - uy * (ahLength / 2);
    return `M ${x} ${y} Q ${cp.x} ${cp.y} ${stopX} ${stopY}`;
  });

  /**
   * Arrowhead polygon points oriented along the curve tangent at the endpoint.
   */
  let arrowheadPoints = $derived.by(() => {
    const { endX, endY } = annotation;
    const { ux, uy } = endTangent;

    // Perpendicular
    const px = -uy;
    const py = ux;

    const { length: ahLength, width: ahWidth } = arrowheadSize;

    // Arrowhead tip is at the endpoint
    const tipX = endX;
    const tipY = endY;

    // Base of arrowhead (offset back along tangent)
    const baseX = endX - ux * ahLength;
    const baseY = endY - uy * ahLength;

    // Two wing points
    const leftX = baseX + px * ahWidth;
    const leftY = baseY + py * ahWidth;
    const rightX = baseX - px * ahWidth;
    const rightY = baseY - py * ahWidth;

    return `${tipX},${tipY} ${leftX},${leftY} ${rightX},${rightY}`;
  });
</script>

<g
  class="arrow-annotation"
  data-annotation-id={annotation.id}
  role="presentation"
  onpointerdown={onPointerDown}
>
  <!-- Invisible wide hit area for easier selection -->
  <path
    d={bezierPath}
    fill="none"
    stroke="transparent"
    stroke-width={HIT_AREA_WIDTH}
    stroke-linecap="round"
    class="arrow-hit-area"
  />

  <!-- Visible Bezier curve -->
  <path
    d={bezierPath}
    fill="none"
    stroke={annotation.strokeColor}
    stroke-width={annotation.strokeWidth}
    stroke-linecap="round"
    stroke-linejoin="round"
  />

  <!-- Arrowhead polygon -->
  <polygon
    points={arrowheadPoints}
    fill={annotation.strokeColor}
    stroke={annotation.strokeColor}
    stroke-width="1"
    stroke-linejoin="round"
  />

  <!-- Selection visuals: dashed guide lines + control point -->
  {#if annotation.selected}
    <!-- Guide line: start to control point -->
    <line
      x1={annotation.x}
      y1={annotation.y}
      x2={controlAbs.x}
      y2={controlAbs.y}
      stroke="#AF3029"
      stroke-width="1"
      stroke-dasharray="4 3"
      class="arrow-guide-line"
    />
    <!-- Guide line: control point to end -->
    <line
      x1={controlAbs.x}
      y1={controlAbs.y}
      x2={annotation.endX}
      y2={annotation.endY}
      stroke="#AF3029"
      stroke-width="1"
      stroke-dasharray="4 3"
      class="arrow-guide-line"
    />
  {/if}
</g>

<style>
  .arrow-hit-area {
    pointer-events: stroke;
    cursor: pointer;
  }

  .arrow-guide-line {
    pointer-events: none;
  }
</style>
