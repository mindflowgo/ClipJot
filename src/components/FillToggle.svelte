<script lang="ts">
  const { modelValue, onUpdateModelValue } = $props<{
    modelValue: boolean;
    onUpdateModelValue?: (value: boolean) => void;
  }>();

  function toggle(): void {
    onUpdateModelValue?.(!modelValue);
  }
</script>

<label class="fill-toggle" role="group" aria-label="Fill toggle">
  <input
    type="checkbox"
    class="fill-toggle__input"
    checked={modelValue}
    aria-label="Enable fill"
    onchange={toggle}
  />
  <span class="fill-toggle__label">Fill</span>
</label>

<style>
  .fill-toggle {
    display: flex;
    align-items: center;
    gap: 4px;
    cursor: pointer;
    user-select: none;
  }

  .fill-toggle__input {
    width: 14px;
    height: 14px;
    accent-color: var(--interactive-default);
    cursor: pointer;
  }

  .fill-toggle__label {
    font-size: 0.75rem;
    color: var(--text-secondary);
  }
</style>
