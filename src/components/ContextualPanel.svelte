<script lang="ts">
  import { useSelection } from "../composables/useSelection";
  import { useTabStore } from "../composables/useTabStore";
  import { useAnnotationStore } from "../composables/useAnnotationStore";
  import { getAnnotationBounds } from "../types/annotations";
  import type { Annotation } from "../types/annotations";
  import { createSvgMutateCommand } from "../commands/SvgMutateCommand";
  import ColorPicker from "./ColorPicker.svelte";
  import StrokeWidthSelector from "./StrokeWidthSelector.svelte";
  import OpacitySlider from "./OpacitySlider.svelte";
  import FillToggle from "./FillToggle.svelte";

  const { selectedIds } = useSelection();
  const { activeTab } = useTabStore();

  let selectedIdsValue = $state(selectedIds.value);
  $effect(() => {
    const unsub = selectedIds.subscribe((value) => {
      selectedIdsValue = value;
    });
    return unsub;
  });

  let activeTabValue = $state(activeTab.value);
  $effect(() => {
    const unsub = activeTab.subscribe((value) => {
      activeTabValue = value;
    });
    return unsub;
  });

  let store = $state<ReturnType<typeof useAnnotationStore> | null>(null);
  $effect(() => {
    store = activeTabValue ? useAnnotationStore(activeTabValue.annotationState) : null;
  });

  /** The single selected annotation (null if 0 or 2+ selected) */
  let selectedAnnotation = $state<Annotation | null>(null);
  $effect(() => {
    if (selectedIdsValue.size !== 1 || !store) {
      selectedAnnotation = null;
      return;
    }
    const id = [...selectedIdsValue][0];
    selectedAnnotation = store.getAnnotation(id) ?? null;
  });

  /** Floating panel is fully replaced by the fixed SubToolbar */
  const visible = false;

  /** Whether the annotation supports fill (rect, ellipse) */
  const hasFill = $derived(
    selectedAnnotation !== null &&
      (selectedAnnotation.type === "rect" || selectedAnnotation.type === "ellipse"),
  );

  /** Whether the annotation supports opacity (rect, ellipse fill opacity) */
  const hasOpacity = $derived(
    selectedAnnotation !== null &&
      (selectedAnnotation.type === "rect" || selectedAnnotation.type === "ellipse"),
  );

  /** Whether stroke width is editable (not callout — callout uses radius) */
  const hasStrokeWidth = $derived(
    selectedAnnotation !== null &&
      selectedAnnotation.type !== "callout" &&
      selectedAnnotation.type !== "text",
  );

  // ── Positioning ──
  let panelStyle = $state<Record<string, string>>({});

  $effect(() => {
    const annotation = selectedAnnotation;
    if (!annotation) return;
    const bounds = getAnnotationBounds(annotation);
    const PANEL_HEIGHT = 72;
    const PANEL_WIDTH = 260;
    const GAP = 8;

    // Default: position above the annotation
    let top = bounds.y - PANEL_HEIGHT - GAP;
    let left = bounds.x + bounds.width / 2 - PANEL_WIDTH / 2;

    // If above would go off-screen, position below
    if (top < 0) {
      top = bounds.y + bounds.height + GAP;
    }

    // Clamp left to stay within a reasonable area
    if (left < 4) left = 4;

    panelStyle = {
      position: "absolute",
      top: `${top}px`,
      left: `${left}px`,
      zIndex: "30",
    };
  });

  // ── Property change handlers with undo support ──

  function commitChange(field: string, before: unknown, after: unknown): void {
    const annotation = selectedAnnotation;
    if (!annotation || !store || !activeTabValue) return;

    const cmd = createSvgMutateCommand(
      annotation.id,
      { [field]: before } as Partial<Annotation>,
      { [field]: after } as Partial<Annotation>,
      store.updateAnnotation,
    );
    activeTabValue.undoRedo.push(cmd);
  }

  function onColorChange(color: string): void {
    const a = selectedAnnotation;
    if (!a) return;
    commitChange("strokeColor", a.strokeColor, color);
  }

  function onWidthChange(width: number): void {
    const a = selectedAnnotation;
    if (!a) return;
    commitChange("strokeWidth", a.strokeWidth, width);
  }

  function onFillChange(fill: boolean): void {
    const a = selectedAnnotation;
    if (!a || (a.type !== "rect" && a.type !== "ellipse")) return;
    commitChange("fill", a.fill, fill);
  }

  function onOpacityChange(opacity: number): void {
    const a = selectedAnnotation;
    if (!a || (a.type !== "rect" && a.type !== "ellipse")) return;
    commitChange("fillOpacity", a.fillOpacity, opacity);
  }
</script>

{#if visible && selectedAnnotation}
  <div
    class="contextual-panel"
    style={`position: ${panelStyle.position}; top: ${panelStyle.top}; left: ${panelStyle.left}; z-index: ${panelStyle.zIndex};`}
    role="toolbar"
    aria-label="Annotation properties"
  >
    <div class="contextual-panel__section" data-section="color">
      <ColorPicker
        modelValue={selectedAnnotation.strokeColor}
        onUpdateModelValue={onColorChange}
      />
    </div>

    {#if hasStrokeWidth}
      <div class="contextual-panel__section" data-section="width">
        <StrokeWidthSelector
          modelValue={selectedAnnotation.strokeWidth}
          onUpdateModelValue={onWidthChange}
        />
      </div>
    {/if}

    {#if hasFill && (selectedAnnotation.type === "rect" || selectedAnnotation.type === "ellipse")}
      <div class="contextual-panel__section" data-section="fill">
        <FillToggle
          modelValue={selectedAnnotation.fill}
          onUpdateModelValue={onFillChange}
        />
      </div>
    {/if}

    {#if hasOpacity && (selectedAnnotation.type === "rect" || selectedAnnotation.type === "ellipse")}
      <div class="contextual-panel__section" data-section="opacity">
        <OpacitySlider
          modelValue={selectedAnnotation.fillOpacity}
          onUpdateModelValue={onOpacityChange}
        />
      </div>
    {/if}
  </div>
{/if}

<style>
  .contextual-panel {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 6px 10px;
    background: var(--surface-elevated);
    border: 1px solid var(--border-default);
    border-radius: 8px;
    box-shadow: var(--shadow-md);
    pointer-events: auto;
    white-space: nowrap;
  }

  .contextual-panel__section {
    display: flex;
    align-items: center;
  }

  .contextual-panel__section + .contextual-panel__section {
    padding-left: 8px;
    border-left: 1px solid var(--border-subtle);
  }
</style>
