<script lang="ts">
  import { createEventDispatcher } from "svelte";
  import type { Tab } from "../types/tab";
  import TabNameEditor from "./TabNameEditor.svelte";

  const { tab, isActive } = $props<{
    tab: Tab;
    isActive: boolean;
  }>();

  const dispatch = createEventDispatcher<{
    select: string;
    close: string;
    rename: [string, string];
  }>();

  let isRenaming = $state(false);

  function handleDoubleClick(): void {
    if (tab.type === "clipboard") return;
    isRenaming = true;
  }

  function handleRenameConfirm(newName: string): void {
    isRenaming = false;
    dispatch("rename", [tab.id, newName]);
  }

  function handleRenameCancel(): void {
    isRenaming = false;
  }

  function handleClose(e: MouseEvent): void {
    e.stopPropagation();
    dispatch("close", tab.id);
  }
</script>

<button
  class="tab-item"
  class:tab-item--active={isActive}
  class:tab-item--clipboard={tab.type === "clipboard"}
  class:tab-item--copied={tab.copiedSinceLastEdit}
  class:tab-item--editing={tab.type === "editing"}
  on:click={() => dispatch("select", tab.id)}
  on:dblclick={handleDoubleClick}
>
  {#if isRenaming}
    <TabNameEditor
      currentName={tab.name}
      on:confirm={(event) => handleRenameConfirm(event.detail)}
      on:cancel={handleRenameCancel}
    />
  {:else}
    <span class="tab-item__name">{tab.name}</span>
  {/if}
  {#if tab.copiedSinceLastEdit && tab.type !== "clipboard"}
    <span class="tab-item__badge" />
  {/if}
  {#if tab.type === "editing"}
    <span
      class="tab-item__close"
      role="button"
      aria-label="Close tab"
      on:click={handleClose}
    >
      <svg
        width="10"
        height="10"
        viewBox="0 0 10 10"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <line
          x1="1"
          y1="1"
          x2="9"
          y2="9"
          stroke="currentColor"
          stroke-width="1.5"
          stroke-linecap="round"
        />
        <line
          x1="9"
          y1="1"
          x2="1"
          y2="9"
          stroke="currentColor"
          stroke-width="1.5"
          stroke-linecap="round"
        />
      </svg>
    </span>
  {/if}
</button>

<style>
  .tab-item {
    display: flex;
    align-items: center;
    gap: 6px;
    padding: 6px 14px;
    font-size: 13px;
    color: var(--text-secondary);
    background: var(--tab-default);
    border: none;
    border-bottom: 2px solid transparent;
    cursor: pointer;
    white-space: nowrap;
    transition:
      background 0.15s,
      color 0.15s;
  }

  .tab-item:hover {
    background: var(--surface-elevated);
  }

  .tab-item--active {
    color: var(--text-primary);
    background: var(--tab-active);
    border-bottom-color: var(--interactive-default);
  }

  .tab-item--clipboard {
    font-weight: 600;
  }

  .tab-item--clipboard.tab-item--active {
    border-bottom-color: var(--tab-clipboard);
  }

  .tab-item__name {
    overflow: hidden;
    text-overflow: ellipsis;
    max-width: 150px;
  }

  .tab-item__badge {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: var(--tab-copied);
    flex-shrink: 0;
  }

  .tab-item__close {
    display: none;
    align-items: center;
    justify-content: center;
    margin-left: 2px;
    color: var(--text-secondary);
    border-radius: 3px;
    padding: 2px;
    flex-shrink: 0;
  }

  .tab-item__close:hover {
    color: var(--text-primary);
    background: var(--surface-panel);
  }

  .tab-item--editing:hover .tab-item__close,
  .tab-item--editing.tab-item--active .tab-item__close {
    display: inline-flex;
  }
</style>
