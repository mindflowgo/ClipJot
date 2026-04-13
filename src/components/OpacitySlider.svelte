<script lang="ts">
  const { modelValue, onUpdateModelValue } = $props<{
    /** Opacity as a fraction 0–1 */
    modelValue: number;
    onUpdateModelValue?: (value: number) => void;
  }>();

  const percentValue = $derived(Math.round(modelValue * 100));

  function handleInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    onUpdateModelValue?.(Number(input.value) / 100);
  }
</script>

<div class="opacity-slider" role="group" aria-label="Opacity">
  <label class="opacity-slider__label" for="opacity-range">
    {percentValue}%
  </label>
  <input
    id="opacity-range"
    type="range"
    class="opacity-slider__input"
    value={percentValue}
    min="0"
    max="100"
    step="5"
    aria-label="Opacity"
    oninput={handleInput}
  />
  <span
    class="opacity-slider__preview"
    style={`opacity: ${modelValue};`}
  ></span>
</div>

<style>
  .opacity-slider {
    display: flex;
    align-items: center;
    gap: 6px;
  }

  .opacity-slider__label {
    font-size: 0.75rem;
    color: var(--text-secondary);
    min-width: 36px;
    text-align: right;
    user-select: none;
  }

  .opacity-slider__input {
    width: 80px;
    height: 4px;
    accent-color: var(--interactive-default);
    cursor: pointer;
  }

  .opacity-slider__preview {
    width: 14px;
    height: 14px;
    border-radius: 50%;
    background: var(--text-primary);
    border: 1px solid var(--border-default);
  }
</style>
