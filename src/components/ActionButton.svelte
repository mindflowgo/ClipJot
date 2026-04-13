<script lang="ts">
  const { icon: Icon, label, disabled = false, onClick } = $props<{
    icon: any;
    label: string;
    disabled?: boolean;
    onClick?: () => void;
  }>();
</script>

<button
  class="action-btn"
  title={label}
  aria-label={label}
  disabled={disabled}
  onclick={onClick}
>
  <Icon size={18} strokeWidth={1.75}></Icon>
</button>

<style>
  .action-btn {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 32px;
    height: 32px;
    padding: 0;
    border: 1px solid transparent;
    border-radius: 6px;
    background: transparent;
    color: var(--text-secondary);
    cursor: pointer;
    transition:
      background 0.15s ease,
      color 0.15s ease;
  }

  .action-btn:hover:not(:disabled) {
    background: var(--surface-elevated);
    color: var(--text-primary);
  }

  .action-btn:active:not(:disabled) {
    background: var(--interactive-active);
    color: var(--text-inverse);
  }

  .action-btn:disabled {
    color: var(--text-disabled);
    cursor: not-allowed;
  }

  .action-btn:focus-visible {
    outline: 2px solid var(--interactive-default);
    outline-offset: 1px;
  }
</style>
