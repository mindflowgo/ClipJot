<script lang="ts">
  const { tabName, onCopyAndClose, onDiscard, onCancel } = $props<{
    tabName: string;
    onCopyAndClose?: () => void;
    onDiscard?: () => void;
    onCancel?: () => void;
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

  function handleBackdropClick(event: MouseEvent): void {
    if (event.target !== event.currentTarget) {
      return;
    }

    onCancel?.();
  }
</script>

<div class="dialog-backdrop" use:portal onclick={handleBackdropClick}>
  <div
    class="dialog"
    role="dialog"
    aria-modal="true"
    aria-labelledby="close-dialog-title"
  >
    <h2 id="close-dialog-title" class="dialog__title">Uncopied edits</h2>
    <p class="dialog__message">
      "{tabName}" has edits that haven't been copied to clipboard.
    </p>
    <div class="dialog__actions">
      <button
        class="dialog__btn dialog__btn--secondary"
        onclick={() => onDiscard?.()}
      >
        Discard
      </button>
      <button
        class="dialog__btn dialog__btn--secondary"
        onclick={() => onCancel?.()}
      >
        Cancel
      </button>
      <button
        class="dialog__btn dialog__btn--primary"
        autofocus
        onclick={() => onCopyAndClose?.()}
      >
        Copy &amp; Close
      </button>
    </div>
  </div>
</div>

<style>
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
