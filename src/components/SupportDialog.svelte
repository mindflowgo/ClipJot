<script lang="ts">
  import { onMount } from "svelte";
  import { openUrl } from "@tauri-apps/plugin-opener";
  import bmcLogo from "../assets/bmc-logo.svg";

  const { onClose } = $props<{
    onClose?: () => void;
  }>();

  function portal(node: HTMLElement): { destroy: () => void } {
    if (typeof document === "undefined") {
      return { destroy() {} };
    }
    const target = document.body;
    target.appendChild(node);
    return {
      destroy() {
        node.remove();
      },
    };
  }

  function onKeydown(event: KeyboardEvent): void {
    if (event.key === "Escape") {
      onClose?.();
    }
  }

  async function handleBuyMeCoffee(): Promise<void> {
    await openUrl("https://www.buymeacoffee.com/marvec");
  }

  function handleBackdropClick(event: MouseEvent): void {
    if (event.target !== event.currentTarget) {
      return;
    }

    onClose?.();
  }

  onMount(() => {
    document.addEventListener("keydown", onKeydown);
    return () => {
      document.removeEventListener("keydown", onKeydown);
    };
  });
</script>

<div class="support-backdrop" use:portal onclick={handleBackdropClick}>
  <div
    class="support-dialog"
    role="dialog"
    aria-modal="true"
    aria-labelledby="support-title"
  >
    <div class="support-dialog__header">
      <h2 id="support-title" class="support-dialog__title">Enjoying ClipJot?</h2>
      <button
        class="support-dialog__close"
        aria-label="Close"
        onclick={() => onClose?.()}
      >
        &times;
      </button>
    </div>

    <div class="support-dialog__body">
      <p class="support-dialog__message">
        ClipJot takes time to maintain and improve. If it's been useful to you,
        consider buying me a coffee - I'll add you to the list of supporters on
        the website!
      </p>
      <button class="support-dialog__bmc-btn" onclick={handleBuyMeCoffee}>
        <img src={bmcLogo} alt="" class="support-dialog__bmc-icon" />
        Buy me a coffee
      </button>
    </div>
  </div>
</div>

<style>
  .support-backdrop {
    position: fixed;
    inset: 0;
    background: var(--overlay-backdrop);
    display: flex;
    align-items: center;
    justify-content: center;
    z-index: 1000;
  }

  .support-dialog {
    background: var(--surface-elevated);
    border-radius: 12px;
    max-width: 400px;
    width: 90%;
    box-shadow: var(--shadow-lg);
  }

  .support-dialog__header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 20px 24px 12px;
    border-bottom: 1px solid var(--border-subtle);
  }

  .support-dialog__title {
    font-size: 18px;
    font-weight: 600;
    color: var(--text-primary);
    margin: 0;
  }

  .support-dialog__close {
    appearance: none;
    background: none;
    border: none;
    font-size: 24px;
    line-height: 1;
    color: var(--text-secondary);
    cursor: pointer;
    padding: 4px 8px;
    border-radius: 6px;
    transition: background 0.15s;
  }

  .support-dialog__close:hover {
    background: var(--surface-panel);
    color: var(--text-primary);
  }

  .support-dialog__body {
    padding: 20px 24px 24px;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 20px;
  }

  .support-dialog__message {
    font-size: 14px;
    line-height: 1.6;
    color: var(--text-secondary);
    margin: 0;
    text-align: center;
  }

  .support-dialog__bmc-btn {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    padding: 10px 20px;
    background: #FFDD00;
    color: #000000;
    border: 2px solid #000000;
    border-radius: 8px;
    font-size: 16px;
    font-family: "Cookie", cursive;
    font-weight: 600;
    cursor: pointer;
    transition: opacity 0.15s;
  }

  .support-dialog__bmc-btn:hover {
    opacity: 0.85;
  }

  .support-dialog__bmc-icon {
    width: 24px;
    height: 24px;
  }
</style>
