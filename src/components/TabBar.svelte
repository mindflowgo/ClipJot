<script lang="ts">
  import { tick } from "svelte";
  import type { Tab } from "../types/tab";
  import { useTabStore } from "../composables/useTabStore";
  import { copyTabToClipboard } from "../composables/useExport";

  const {
    tabs,
    activeTabId,
    setActiveTab,
    closeTab,
    renameTab,
    markTabCopied,
    requestCloseTab,
  } = useTabStore();

  let tabsValue = $state<Tab[]>(tabs.value);
  let activeTabIdValue = $state(activeTabId.value);

  $effect(() => {
    const unsubscribe = tabs.subscribe((value) => {
      tabsValue = value;
    });
    return () => unsubscribe();
  });

  $effect(() => {
    const unsubscribe = activeTabId.subscribe((value) => {
      activeTabIdValue = value;
    });
    return () => unsubscribe();
  });

  /** Tab ID pending close confirmation (null = no dialog open) */
  let pendingCloseTabId = $state<string | null>(null);
  let pendingCloseTabName = $state("");

  let renamingTabId = $state<string | null>(null);
  let renameValue = $state("");
  let renameInput: HTMLInputElement | null = $state(null);

  async function handleClose(tabId: string): Promise<void> {
    const tab = tabsValue.find((t) => t.id === tabId);
    if (!tab || tab.type === "clipboard") return;

    const closeResult = await requestCloseTab(tabId);
    if (closeResult === "needs-warning") {
      pendingCloseTabId = tabId;
      pendingCloseTabName = tab.name;
    }
  }

  async function handleCopyAndClose(): Promise<void> {
    if (pendingCloseTabId) {
      const tab = tabsValue.find((candidate) => candidate.id === pendingCloseTabId);
      if (tab) {
        try {
          await copyTabToClipboard(tab);
          markTabCopied(tab.id);
        } catch (error) {
          console.error("Copy before close failed:", error);
        }
      }
      closeTab(pendingCloseTabId);
    }
    pendingCloseTabId = null;
    pendingCloseTabName = "";
  }

  function handleDiscard(): void {
    if (pendingCloseTabId) {
      closeTab(pendingCloseTabId);
    }
    pendingCloseTabId = null;
    pendingCloseTabName = "";
  }

  function handleCancelClose(): void {
    pendingCloseTabId = null;
    pendingCloseTabName = "";
  }

  function handleDialogBackdropClick(event: MouseEvent): void {
    if (event.target !== event.currentTarget) {
      return;
    }

    handleCancelClose();
  }

  function startRename(tab: Tab): void {
    if (tab.type === "clipboard") return;
    renamingTabId = tab.id;
    renameValue = tab.name;
    tick().then(() => renameInput?.select());
  }

  function confirmRename(tabId: string): void {
    renamingTabId = null;
    renameTab(tabId, renameValue);
  }

  function cancelRename(): void {
    renamingTabId = null;
  }

  function handleRenameKeydown(event: KeyboardEvent, tabId: string): void {
    if (event.key === "Enter") {
      confirmRename(tabId);
    } else if (event.key === "Escape") {
      cancelRename();
    }
  }

  function handleRenameBlur(tabId: string): void {
    confirmRename(tabId);
  }
</script>

<div class="tab-bar">
  {#each tabsValue as tab (tab.id)}
    <button
      class="tab-item"
      class:tab-item--active={tab.id === activeTabIdValue}
      class:tab-item--clipboard={tab.type === "clipboard"}
      class:tab-item--copied={tab.copiedSinceLastEdit}
      class:tab-item--editing={tab.type === "editing"}
      onclick={() => setActiveTab(tab.id)}
      ondblclick={() => startRename(tab)}
    >
      {#if renamingTabId === tab.id}
        <input
          bind:this={renameInput}
          bind:value={renameValue}
          class="tab-name-editor"
          type="text"
          onkeydown={(event) => handleRenameKeydown(event, tab.id)}
          onblur={() => handleRenameBlur(tab.id)}
        />
      {:else}
        <span class="tab-item__name">{tab.name}</span>
      {/if}
      {#if tab.copiedSinceLastEdit && tab.type !== "clipboard"}
        <span class="tab-item__badge"></span>
      {/if}
      {#if tab.type === "editing"}
        <span
          class="tab-item__close"
          role="button"
          aria-label="Close tab"
          onclick={(event) => {
            event.stopPropagation();
            void handleClose(tab.id);
          }}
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
  {/each}
</div>

{#if pendingCloseTabId}
  <div class="dialog-backdrop" onclick={handleDialogBackdropClick}>
    <div
      class="dialog"
      role="dialog"
      aria-modal="true"
      aria-labelledby="close-dialog-title"
    >
      <h2 id="close-dialog-title" class="dialog__title">Uncopied edits</h2>
      <p class="dialog__message">
        "{pendingCloseTabName}" has edits that haven't been copied to clipboard.
      </p>
      <div class="dialog__actions">
        <button class="dialog__btn dialog__btn--secondary" onclick={handleDiscard}>
          Discard
        </button>
        <button class="dialog__btn dialog__btn--secondary" onclick={handleCancelClose}>
          Cancel
        </button>
        <button
          class="dialog__btn dialog__btn--primary"
          autofocus
          onclick={() => void handleCopyAndClose()}
        >
          Copy &amp; Close
        </button>
      </div>
    </div>
  </div>
{/if}

<style>
  .tab-bar {
    display: flex;
    flex-wrap: wrap;
    flex-shrink: 0;
    min-height: 36px;
    background: var(--surface-panel);
    border-bottom: 1px solid var(--border-subtle);
    padding: 0 8px;
    align-items: center;
  }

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

  .dialog-backdrop {
    position: fixed;
    inset: 0;
    background: var(--overlay-backdrop);
    display: flex;
    align-items: center;
    justify-content: center;
    z-index: 1000;
  }

  .dialog {
    background: var(--surface-elevated);
    border-radius: 12px;
    padding: 24px;
    max-width: 400px;
    width: 90%;
    box-shadow: var(--shadow-lg);
  }

  .dialog__title {
    font-size: 16px;
    font-weight: 600;
    color: var(--text-primary);
    margin: 0 0 8px;
  }

  .dialog__message {
    font-size: 14px;
    color: var(--text-secondary);
    margin: 0 0 20px;
    line-height: 1.5;
  }

  .dialog__actions {
    display: flex;
    gap: 8px;
    justify-content: flex-end;
  }

  .dialog__btn {
    padding: 8px 16px;
    border-radius: 6px;
    font-size: 14px;
    font-weight: 500;
    cursor: pointer;
    border: none;
    transition: background 0.15s;
  }

  .dialog__btn--primary {
    background: var(--interactive-default);
    color: var(--text-inverse);
  }

  .dialog__btn--primary:hover {
    background: var(--interactive-hover);
  }

  .dialog__btn--secondary {
    background: transparent;
    color: var(--text-secondary);
    border: 1px solid var(--border-default);
  }

  .dialog__btn--secondary:hover {
    background: var(--surface-panel);
  }
</style>
