<script lang="ts">
  import { computed, ref } from "../lib/reactivity";

  const { modelValue, onUpdateModelValue } = $props<{
    modelValue: string;
    onUpdateModelValue?: (color: string) => void;
  }>();

  const SWATCHES: readonly { hex: string; token: string; label: string }[] = [
    { hex: "#D14D41", token: "--annotation-red", label: "Red" },
    { hex: "#DA702C", token: "--annotation-orange", label: "Orange" },
    { hex: "#D0A215", token: "--annotation-yellow", label: "Yellow" },
    { hex: "#879A39", token: "--annotation-green", label: "Green" },
    { hex: "#3AA99F", token: "--annotation-cyan", label: "Cyan" },
    { hex: "#4385BE", token: "--annotation-blue", label: "Blue" },
    { hex: "#8B7EC8", token: "--annotation-purple", label: "Purple" },
    { hex: "#CE5D97", token: "--annotation-magenta", label: "Magenta" },
    { hex: "#100F0F", token: "--annotation-black", label: "Black" },
    { hex: "#FFFCF0", token: "--annotation-white", label: "White" },
  ] as const;

  const recentColors = ref<string[]>([]);
  const MAX_RECENT = 8;

  function emitColor(color: string): void {
    onUpdateModelValue?.(color);
  }

  function addToRecent(color: string): void {
    const normalized = color.toUpperCase();
    const isBuiltinSwatch = SWATCHES.some(
      (swatch) => swatch.hex.toUpperCase() === normalized,
    );
    if (isBuiltinSwatch) return;

    const filtered = recentColors.value.filter(
      (recent) => recent.toUpperCase() !== normalized,
    );
    recentColors.value = [color, ...filtered].slice(0, MAX_RECENT);
  }

  function handleCustomColor(event: Event): void {
    const input = event.currentTarget as HTMLInputElement;
    addToRecent(input.value);
    emitColor(input.value);
  }

  const isCustomColor = computed(() => {
    const upper = modelValue.toUpperCase();
    return (
      !SWATCHES.some((swatch) => swatch.hex.toUpperCase() === upper) &&
      !recentColors.value.some((recent) => recent.toUpperCase() === upper)
    );
  });
</script>

<div class="color-picker" role="group" aria-label="Color picker">
  <div class="color-picker__swatches" role="radiogroup" aria-label="Preset colors">
    {#each SWATCHES as swatch (swatch.hex)}
      <button
        class="color-picker__swatch"
        class:color-picker__swatch--active={modelValue.toUpperCase() === swatch.hex.toUpperCase()}
        style={`background-color: var(${swatch.token})`}
        aria-label={swatch.label}
        aria-checked={modelValue.toUpperCase() === swatch.hex.toUpperCase()}
        role="radio"
        type="button"
        onclick={() => emitColor(swatch.hex)}
      ></button>
    {/each}

    <label
      class="color-picker__custom"
      class:color-picker__custom--active={isCustomColor.value}
      aria-label="Custom color"
    >
      <input
        type="color"
        class="color-picker__custom-input"
        value={modelValue}
        oninput={handleCustomColor}
      />
      <span class="color-picker__custom-icon">+</span>
    </label>
  </div>

  {#if recentColors.value.length > 0}
    <div class="color-picker__recent" role="radiogroup" aria-label="Recent colors">
      {#each recentColors.value as color (color)}
        <button
          class="color-picker__swatch color-picker__swatch--recent"
          class:color-picker__swatch--active={modelValue.toUpperCase() === color.toUpperCase()}
          style={`background-color: ${color}`}
          aria-label={`Recent: ${color}`}
          aria-checked={modelValue.toUpperCase() === color.toUpperCase()}
          role="radio"
          type="button"
          onclick={() => emitColor(color)}
        ></button>
      {/each}
    </div>
  {/if}
</div>

<style>
  .color-picker {
    display: flex;
    flex-direction: column;
    gap: 4px;
  }

  .color-picker__swatches {
    display: flex;
    align-items: center;
    gap: 3px;
  }

  .color-picker__swatch {
    width: 20px;
    height: 20px;
    border-radius: 50%;
    border: 2px solid transparent;
    cursor: pointer;
    padding: 0;
    outline: none;
    transition: border-color 0.1s ease;
  }

  .color-picker__swatch:hover {
    border-color: var(--border-strong);
  }

  .color-picker__swatch--active {
    border-color: var(--interactive-default);
    box-shadow: var(--shadow-sm);
  }

  .color-picker__swatch--recent {
    width: 16px;
    height: 16px;
  }

  .color-picker__custom {
    position: relative;
    width: 20px;
    height: 20px;
    border-radius: 50%;
    border: 2px dashed var(--border-default);
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
    transition: border-color 0.1s ease;
  }

  .color-picker__custom:hover {
    border-color: var(--border-strong);
  }

  .color-picker__custom--active {
    border-color: var(--interactive-default);
  }

  .color-picker__custom-input {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    opacity: 0;
    cursor: pointer;
  }

  .color-picker__custom-icon {
    font-size: 12px;
    line-height: 1;
    color: var(--text-secondary);
    pointer-events: none;
  }

  .color-picker__recent {
    display: flex;
    align-items: center;
    gap: 3px;
  }
</style>
