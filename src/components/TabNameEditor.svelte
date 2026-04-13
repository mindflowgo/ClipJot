<script lang="ts">
  import { createEventDispatcher, onMount, tick } from "svelte";

  const { currentName } = $props<{
    currentName: string;
  }>();

  const dispatch = createEventDispatcher<{
    confirm: string;
    cancel: void;
  }>();

  let inputRef = $state<HTMLInputElement | null>(null);
  let value = $state(currentName);

  onMount(async () => {
    await tick();
    inputRef?.select();
  });

  function handleKeydown(e: KeyboardEvent): void {
    if (e.key === "Enter") {
      dispatch("confirm", value);
    } else if (e.key === "Escape") {
      dispatch("cancel");
    }
  }
</script>

<input
  bind:this={inputRef}
  bind:value={value}
  class="tab-name-editor"
  type="text"
  on:keydown={handleKeydown}
  on:blur={() => dispatch("confirm", value)}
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
