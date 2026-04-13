<script lang="ts">
  import { onMount, tick } from "svelte";

  const { currentName, onConfirm, onCancel } = $props<{
    currentName: string;
    onConfirm?: (name: string) => void;
    onCancel?: () => void;
  }>();

  let inputRef = $state<HTMLInputElement | null>(null);
  let value = $state(currentName);

  onMount(async () => {
    await tick();
    inputRef?.select();
  });

  function handleKeydown(e: KeyboardEvent): void {
    if (e.key === "Enter") {
      onConfirm?.(value);
    } else if (e.key === "Escape") {
      onCancel?.();
    }
  }
</script>

<input
  bind:this={inputRef}
  bind:value={value}
  class="tab-name-editor"
  type="text"
  onkeydown={handleKeydown}
  onblur={() => onConfirm?.(value)}
/>

<style>
  .tab-name-editor {
    width: 100px;
    padding: 2px 4px;
    font-size: 13px;
    font-family: inherit;
    background: var(--surface-elevated);
    border: 1px solid var(--interactive-default);
    border-radius: 3px;
    color: var(--text-primary);
    outline: none;
  }
</style>
