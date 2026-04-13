<script lang="ts">
  import { createEventDispatcher, onMount } from "svelte";

  const { message, type = "success", duration = 1000 } = $props<{
    message: string;
    type?: "success" | "error" | "warning";
    duration?: number;
  }>();

  const dispatch = createEventDispatcher<{
    dismiss: void;
  }>();

  let visible = $state(false);
  let timer: ReturnType<typeof setTimeout> | null = null;
  let dismissTimer: ReturnType<typeof setTimeout> | null = null;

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

  onMount(() => {
    const raf = requestAnimationFrame(() => {
      visible = true;
    });

    timer = setTimeout(() => {
      visible = false;
      dismissTimer = setTimeout(() => dispatch("dismiss"), 200);
    }, duration);

    return () => {
      cancelAnimationFrame(raf);
      if (timer) clearTimeout(timer);
      if (dismissTimer) clearTimeout(dismissTimer);
    };
  });
</script>

<div
  class={`toast toast--${type}`}
  class:toast--visible={visible}
  role="alert"
  aria-live="polite"
  use:portal
>
  {message}
</div>

<style>
  .toast {
    position: fixed;
    bottom: 24px;
    left: 50%;
    transform: translateX(-50%) translateY(20px);
    padding: 10px 20px;
    border-radius: 8px;
    font-size: 14px;
    font-weight: 500;
    opacity: 0;
    transition:
      opacity 0.2s,
      transform 0.2s;
    z-index: 2000;
    pointer-events: none;
  }

  .toast--visible {
    opacity: 1;
    transform: translateX(-50%) translateY(0);
  }

  .toast--success {
    background: var(--feedback-success);
    color: var(--text-inverse);
  }

  .toast--error {
    background: var(--feedback-error);
    color: var(--text-inverse);
  }

  .toast--warning {
    background: var(--feedback-warning);
    color: var(--text-primary);
  }
</style>
