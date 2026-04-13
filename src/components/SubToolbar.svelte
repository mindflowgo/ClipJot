<script lang="ts">
  import { Check, X } from "@lucide/svelte";
  import { useToolStore } from "../composables/useToolStore";
  import { useSelection } from "../composables/useSelection";
  import { useTabStore } from "../composables/useTabStore";
  import { useAnnotationStore } from "../composables/useAnnotationStore";
  import { createSvgMutateCommand } from "../commands/SvgMutateCommand";
  import { isFreehandTool, isShapeTool, isLineTool } from "../types/tools";
  import type {
    RedactStyle,
    RedactStrength,
    AspectRatioPreset,
  } from "../types/tools";
  import type {
    Annotation,
    TextAnnotation,
    RectAnnotation,
    EllipseAnnotation,
    CalloutAnnotation,
  } from "../types/annotations";
  import { useCopyStats } from "../composables/useCopyStats";
  import ColorPicker from "./ColorPicker.svelte";
  import StrokeWidthSelector from "./StrokeWidthSelector.svelte";
  import OpacitySlider from "./OpacitySlider.svelte";
  import FillToggle from "./FillToggle.svelte";
  import RedactStylePicker from "./RedactStylePicker.svelte";
  import FontSizeSelector from "./FontSizeSelector.svelte";
  import CalloutSizeSelector from "./CalloutSizeSelector.svelte";
  import RedactStrengthSelector from "./RedactStrengthSelector.svelte";
  import AspectRatioSelector from "./AspectRatioSelector.svelte";
  import SupportDialog from "./SupportDialog.svelte";

  const {
    cropPending = false,
    onCropApply,
    onCropCancel,
  } = $props<{
    cropPending?: boolean;
    onCropApply?: () => void;
    onCropCancel?: () => void;
  }>();

  const {
    activeTool,
    settingsVersion,
    getToolSettings,
    updateToolSettings,
    getShapeSettings,
    updateShapeSettings,
    getLineSettings,
    updateLineSettings,
    getCalloutSettings,
    updateCalloutSettings,
    getTextSettings,
    updateTextSettings,
    getRedactSettings,
    updateRedactSettings,
    getCropSettings,
    updateCropSettings,
  } = useToolStore();

  const { selectedIds } = useSelection();
  const { activeTab } = useTabStore();
  const { count } = useCopyStats();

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

  const selectedAnnotation = $derived.by<Annotation | null>(() => {
    if ($activeTool !== "select" || $selectedIds.size !== 1) {
      return null;
    }

    const selectedId = $selectedIds.values().next().value as string | undefined;
    if (!selectedId) {
      return null;
    }

    return annotationsById.get(selectedId) ?? null;
  });

  const selType = $derived(selectedAnnotation?.type ?? null);
  const selIsShape = $derived(selType === "rect" || selType === "ellipse");
  const selIsLine = $derived(selType === "arrow" || selType === "line");
  const selIsCallout = $derived(selType === "callout");
  const selIsText = $derived(selType === "text");

  const counterDigits = $derived(
    String($count % 100000).padStart(5, "0").split(""),
  );

  let showSupport = $state(false);

  $effect(() => {
    if ($count === 30) {
      showSupport = true;
    }
  });

  const showColor = $derived.by(() => {
    if (selIsCallout) {
      return false;
    }
    if (selectedAnnotation) {
      return true;
    }

    const tool = $activeTool;
    return (
      tool === "pen" ||
      tool === "pencil" ||
      tool === "marker" ||
      tool === "arrow" ||
      tool === "line" ||
      tool === "rect" ||
      tool === "ellipse" ||
      tool === "text"
    );
  });

  const showWidth = $derived.by(() => {
    if (selIsShape || selIsLine) {
      return true;
    }

    const tool = $activeTool;
    return (
      tool === "pen" ||
      tool === "pencil" ||
      tool === "marker" ||
      tool === "eraser" ||
      tool === "arrow" ||
      tool === "line" ||
      tool === "rect" ||
      tool === "ellipse"
    );
  });

  const showOpacity = $derived($activeTool === "marker");
  const showFill = $derived(selIsShape || isShapeTool($activeTool));

  const showFillColor = $derived.by(() => {
    if (selIsShape) {
      const annotation = selectedAnnotation as RectAnnotation | EllipseAnnotation;
      return annotation.fill;
    }

    if (!isShapeTool($activeTool)) {
      return false;
    }

    void $settingsVersion;
    return getShapeSettings($activeTool).fill;
  });

  const showFillOpacity = $derived.by(() => {
    if (selIsShape) {
      const annotation = selectedAnnotation as RectAnnotation | EllipseAnnotation;
      return annotation.fill;
    }

    if (!isShapeTool($activeTool)) {
      return false;
    }

    void $settingsVersion;
    return getShapeSettings($activeTool).fill;
  });

  const showCalloutColor = $derived(selIsCallout || $activeTool === "callout");
  const showCalloutSize = $derived(selIsCallout || $activeTool === "callout");
  const showFontSize = $derived($activeTool === "text" || selIsText);
  const showRedactStyle = $derived($activeTool === "redact");

  const showRedactStrength = $derived.by(() => {
    if ($activeTool !== "redact") {
      return false;
    }

    void $settingsVersion;
    return getRedactSettings().style !== "solid";
  });

  const showCrop = $derived($activeTool === "crop");

  const currentColor = $derived.by(() => {
    void $settingsVersion;

    if (selectedAnnotation) {
      if (selectedAnnotation.type === "callout") {
        return (selectedAnnotation as CalloutAnnotation).fillColor;
      }
      return selectedAnnotation.strokeColor;
    }

    const tool = $activeTool;
    if (isFreehandTool(tool)) return getToolSettings(tool).color;
    if (isShapeTool(tool)) return getShapeSettings(tool).color;
    if (isLineTool(tool)) return getLineSettings(tool).color;
    if (tool === "text") return getTextSettings().color;
    return "#D14D41";
  });

  const currentWidth = $derived.by(() => {
    void $settingsVersion;

    if (selectedAnnotation && (selIsShape || selIsLine)) {
      return selectedAnnotation.strokeWidth;
    }

    const tool = $activeTool;
    if (isFreehandTool(tool)) return getToolSettings(tool).width;
    if (isShapeTool(tool)) return getShapeSettings(tool).width;
    if (isLineTool(tool)) return getLineSettings(tool).width;
    return 4;
  });

  const currentOpacity = $derived.by(() => {
    void $settingsVersion;
    if ($activeTool === "marker") {
      return getToolSettings("marker").opacity;
    }
    return 1;
  });

  const currentFill = $derived.by(() => {
    void $settingsVersion;
    if (selIsShape) {
      return (selectedAnnotation as RectAnnotation | EllipseAnnotation).fill;
    }
    if (isShapeTool($activeTool)) {
      return getShapeSettings($activeTool).fill;
    }
    return false;
  });

  const currentFillColor = $derived.by(() => {
    void $settingsVersion;
    if (selIsShape) {
      return (selectedAnnotation as RectAnnotation | EllipseAnnotation).fillColor;
    }
    if (isShapeTool($activeTool)) {
      return getShapeSettings($activeTool).fillColor;
    }
    return "#D14D41";
  });

  const currentFillOpacity = $derived.by(() => {
    void $settingsVersion;
    if (selIsShape) {
      return (selectedAnnotation as RectAnnotation | EllipseAnnotation).fillOpacity;
    }
    if (isShapeTool($activeTool)) {
      return getShapeSettings($activeTool).fillOpacity;
    }
    return 0.3;
  });

  const currentCalloutColor = $derived.by(() => {
    void $settingsVersion;
    if (selIsCallout) {
      return (selectedAnnotation as CalloutAnnotation).fillColor;
    }
    return getCalloutSettings().fillColor;
  });

  const currentCalloutSize = $derived.by(() => {
    void $settingsVersion;
    if (selIsCallout) {
      return (selectedAnnotation as CalloutAnnotation).radius;
    }
    return getCalloutSettings().radius;
  });

  const currentFontSize = $derived.by(() => {
    void $settingsVersion;
    if (selIsText) {
      return (selectedAnnotation as TextAnnotation).fontSize;
    }
    return getTextSettings().fontSize;
  });

  const currentRedactStyle = $derived.by(() => {
    void $settingsVersion;
    return getRedactSettings().style;
  });

  const currentRedactStrength = $derived.by(() => {
    void $settingsVersion;
    return getRedactSettings().strength;
  });

  const currentAspectRatio = $derived.by(() => {
    void $settingsVersion;
    return getCropSettings().aspectRatio;
  });

  function commitAnnotationChange(
    field: string,
    before: unknown,
    after: unknown,
  ): void {
    if (!selectedAnnotation || !annotationStore || !$activeTab) {
      return;
    }

    const cmd = createSvgMutateCommand(
      selectedAnnotation.id,
      { [field]: before } as Partial<Annotation>,
      { [field]: after } as Partial<Annotation>,
      annotationStore.updateAnnotation,
    );

    $activeTab.undoRedo.push(cmd);
  }

  function onColorChange(color: string): void {
    if (selectedAnnotation) {
      if (selectedAnnotation.type === "callout") {
        commitAnnotationChange(
          "fillColor",
          (selectedAnnotation as CalloutAnnotation).fillColor,
          color,
        );
      } else {
        commitAnnotationChange("strokeColor", selectedAnnotation.strokeColor, color);
      }
      return;
    }

    const tool = $activeTool;
    if (isFreehandTool(tool)) updateToolSettings(tool, { color });
    else if (isShapeTool(tool)) updateShapeSettings(tool, { color });
    else if (isLineTool(tool)) updateLineSettings(tool, { color });
    else if (tool === "text") updateTextSettings({ color });
  }

  function onWidthChange(width: number): void {
    if (selectedAnnotation && (selIsShape || selIsLine)) {
      commitAnnotationChange("strokeWidth", selectedAnnotation.strokeWidth, width);
      return;
    }

    const tool = $activeTool;
    if (isFreehandTool(tool)) updateToolSettings(tool, { width });
    else if (isShapeTool(tool)) updateShapeSettings(tool, { width });
    else if (isLineTool(tool)) updateLineSettings(tool, { width });
  }

  function onOpacityChange(opacity: number): void {
    if ($activeTool === "marker") {
      updateToolSettings("marker", { opacity });
    }
  }

  function onFillChange(fill: boolean): void {
    if (selIsShape) {
      commitAnnotationChange(
        "fill",
        (selectedAnnotation as RectAnnotation | EllipseAnnotation).fill,
        fill,
      );
      return;
    }

    if (isShapeTool($activeTool)) {
      updateShapeSettings($activeTool, { fill });
    }
  }

  function onFillColorChange(fillColor: string): void {
    if (selIsShape) {
      commitAnnotationChange(
        "fillColor",
        (selectedAnnotation as RectAnnotation | EllipseAnnotation).fillColor,
        fillColor,
      );
      return;
    }

    if (isShapeTool($activeTool)) {
      updateShapeSettings($activeTool, { fillColor });
    }
  }

  function onFillOpacityChange(fillOpacity: number): void {
    if (selIsShape) {
      commitAnnotationChange(
        "fillOpacity",
        (selectedAnnotation as RectAnnotation | EllipseAnnotation).fillOpacity,
        fillOpacity,
      );
      return;
    }

    if (isShapeTool($activeTool)) {
      updateShapeSettings($activeTool, { fillOpacity });
    }
  }

  function onCalloutColorChange(fillColor: string): void {
    if (selIsCallout) {
      commitAnnotationChange(
        "fillColor",
        (selectedAnnotation as CalloutAnnotation).fillColor,
        fillColor,
      );
      return;
    }

    updateCalloutSettings({ fillColor });
  }

  function onCalloutSizeChange(radius: number): void {
    if (selIsCallout) {
      commitAnnotationChange(
        "radius",
        (selectedAnnotation as CalloutAnnotation).radius,
        radius,
      );
      return;
    }

    updateCalloutSettings({ radius });
  }

  function onFontSizeChange(fontSize: number): void {
    if (selIsText) {
      const annotation = selectedAnnotation as TextAnnotation;
      const minHeight = Math.ceil(fontSize * 1.4) + 8;
      const before: Partial<TextAnnotation> = { fontSize: annotation.fontSize };
      const after: Partial<TextAnnotation> = { fontSize };

      if (annotation.height < minHeight) {
        before.height = annotation.height;
        after.height = minHeight;
      }

      if (!annotationStore || !$activeTab) {
        return;
      }

      const cmd = createSvgMutateCommand(
        annotation.id,
        before as Partial<Annotation>,
        after as Partial<Annotation>,
        annotationStore.updateAnnotation,
      );

      $activeTab.undoRedo.push(cmd);
      return;
    }

    updateTextSettings({ fontSize });
  }

  function onRedactStyleChange(style: RedactStyle): void {
    updateRedactSettings({ style });
  }

  function onRedactStrengthChange(strength: RedactStrength): void {
    updateRedactSettings({ strength });
  }

  function onAspectRatioChange(aspectRatio: AspectRatioPreset): void {
    updateCropSettings({ aspectRatio });
  }

  function openSupport(): void {
    showSupport = true;
  }

  function onCounterKeydown(event: KeyboardEvent): void {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      openSupport();
    }
  }
</script>

<div class="sub-toolbar" role="toolbar" aria-label="Tool settings">
  {#if showColor}
    <div class="sub-toolbar__section" data-section="color">
      <span class="sub-toolbar__label">Color</span>
      <ColorPicker modelValue={currentColor} onUpdateModelValue={onColorChange} />
    </div>
  {/if}

  {#if showWidth}
    <div class="sub-toolbar__section" data-section="width">
      <span class="sub-toolbar__label">Width</span>
      <StrokeWidthSelector
        modelValue={currentWidth}
        onUpdateModelValue={onWidthChange}
      />
    </div>
  {/if}

  {#if showOpacity}
    <div class="sub-toolbar__section" data-section="opacity">
      <span class="sub-toolbar__label">Opacity</span>
      <OpacitySlider
        modelValue={currentOpacity}
        onUpdateModelValue={onOpacityChange}
      />
    </div>
  {/if}

  {#if showFill}
    <div class="sub-toolbar__section" data-section="fill">
      <FillToggle modelValue={currentFill} onUpdateModelValue={onFillChange} />
    </div>
  {/if}

  {#if showFillColor}
    <div class="sub-toolbar__section" data-section="fillColor">
      <span class="sub-toolbar__label">Fill</span>
      <ColorPicker
        modelValue={currentFillColor}
        onUpdateModelValue={onFillColorChange}
      />
    </div>
  {/if}

  {#if showFillOpacity}
    <div class="sub-toolbar__section" data-section="fillOpacity">
      <span class="sub-toolbar__label">Fill opacity</span>
      <OpacitySlider
        modelValue={currentFillOpacity}
        onUpdateModelValue={onFillOpacityChange}
      />
    </div>
  {/if}

  {#if showCalloutColor}
    <div class="sub-toolbar__section" data-section="calloutColor">
      <span class="sub-toolbar__label">Color</span>
      <ColorPicker
        modelValue={currentCalloutColor}
        onUpdateModelValue={onCalloutColorChange}
      />
    </div>
  {/if}

  {#if showCalloutSize}
    <div class="sub-toolbar__section" data-section="calloutSize">
      <span class="sub-toolbar__label">Size</span>
      <CalloutSizeSelector
        modelValue={currentCalloutSize}
        onUpdateModelValue={onCalloutSizeChange}
      />
    </div>
  {/if}

  {#if showFontSize}
    <div class="sub-toolbar__section" data-section="fontSize">
      <span class="sub-toolbar__label">Size</span>
      <FontSizeSelector
        modelValue={currentFontSize}
        onUpdateModelValue={onFontSizeChange}
      />
    </div>
  {/if}

  {#if showRedactStyle}
    <div class="sub-toolbar__section" data-section="redactStyle">
      <span class="sub-toolbar__label">Style</span>
      <RedactStylePicker
        modelValue={currentRedactStyle}
        onUpdateModelValue={onRedactStyleChange}
      />
    </div>
  {/if}

  {#if showRedactStrength}
    <div class="sub-toolbar__section" data-section="redactStrength">
      <span class="sub-toolbar__label">Strength</span>
      <RedactStrengthSelector
        modelValue={currentRedactStrength}
        onUpdateModelValue={onRedactStrengthChange}
      />
    </div>
  {/if}

  {#if showCrop}
    <div class="sub-toolbar__section" data-section="cropRatio">
      <span class="sub-toolbar__label">Ratio</span>
      <AspectRatioSelector
        modelValue={currentAspectRatio}
        onUpdateModelValue={onAspectRatioChange}
      />
    </div>
  {/if}

  {#if showCrop && cropPending}
    <div class="sub-toolbar__section" data-section="cropActions">
      <button
        class="sub-toolbar__action-btn sub-toolbar__action-btn--apply"
        title="Apply crop (Enter)"
        type="button"
        onclick={onCropApply}
      >
        <Check size={14} />
        <span>Apply</span>
      </button>
      <button
        class="sub-toolbar__action-btn sub-toolbar__action-btn--cancel"
        title="Cancel crop (Esc)"
        type="button"
        onclick={onCropCancel}
      >
        <X size={14} />
        <span>Cancel</span>
      </button>
    </div>
  {/if}

  <div
    class="sub-toolbar__counter"
    title="Copy and save counter — click to support ClipJot!"
    role="button"
    tabindex="0"
    onclick={openSupport}
    onkeydown={onCounterKeydown}
  >
    {#each counterDigits as digit, index (index)}
      <span class="sub-toolbar__counter-digit">{digit}</span>
    {/each}
  </div>
</div>

{#if showSupport}
  <SupportDialog on:close={() => (showSupport = false)} />
{/if}

<style>
  .sub-toolbar {
    flex-shrink: 0;
    height: 36px;
    display: flex;
    align-items: center;
    padding: 0 8px;
    gap: 12px;
    background: var(--surface-app);
    border-bottom: 1px solid var(--border-subtle);
    overflow-x: auto;
    overflow-y: hidden;
  }

  .sub-toolbar__section {
    display: flex;
    align-items: center;
    gap: 6px;
    flex-shrink: 0;
  }

  .sub-toolbar__section + .sub-toolbar__section {
    padding-left: 12px;
    border-left: 1px solid var(--border-subtle);
  }

  .sub-toolbar__label {
    font-size: 0.7rem;
    color: var(--text-secondary);
    text-transform: uppercase;
    letter-spacing: 0.04em;
    user-select: none;
    white-space: nowrap;
  }

  .sub-toolbar__action-btn {
    display: flex;
    align-items: center;
    gap: 4px;
    padding: 2px 10px;
    border-radius: 4px;
    border: 1px solid var(--border-subtle);
    background: transparent;
    color: var(--text-secondary);
    font-size: 0.75rem;
    cursor: pointer;
    transition:
      border-color 0.1s ease,
      background-color 0.1s ease,
      color 0.1s ease;
  }

  .sub-toolbar__action-btn:hover {
    border-color: var(--border-default);
    color: var(--text-primary);
  }

  .sub-toolbar__action-btn--apply {
    border-color: var(--interactive-default);
    color: var(--interactive-default);
  }

  .sub-toolbar__action-btn--apply:hover {
    background: var(--interactive-default);
    color: var(--text-inverse);
  }

  .sub-toolbar__action-btn--cancel:hover {
    border-color: var(--border-default);
  }

  .sub-toolbar__counter {
    margin-left: auto;
    flex-shrink: 0;
    display: flex;
    border: 1px solid var(--border-default);
    border-radius: 3px;
    overflow: hidden;
    cursor: pointer;
    user-select: none;
    transition: border-color 0.15s;
  }

  .sub-toolbar__counter:hover {
    border-color: var(--interactive-default);
  }

  .sub-toolbar__counter-digit {
    width: 14px;
    height: 20px;
    display: flex;
    align-items: center;
    justify-content: center;
    font-family: ui-monospace, monospace;
    font-size: 0.72rem;
    font-variant-numeric: tabular-nums;
    color: var(--text-primary);
    background: var(--surface-panel);
    border-right: 1px solid var(--border-subtle);
  }

  .sub-toolbar__counter-digit:last-child {
    border-right: none;
  }
</style>
