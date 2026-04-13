<script lang="ts">
  import { onMount } from "svelte";
  import { useSettings } from "../composables/useSettings";
  import type { ThemeSetting } from "../composables/useSettings";

  const { onClose } = $props<{
    onClose?: () => void;
  }>();

  const {
    theme,
    autoCopyOnClose,
    tabNamePattern,
    hotkey,
    zoomSensitivity,
    autostart,
    showInTray,
    setTheme,
    setAutoCopyOnClose,
    setTabNamePattern,
    setZoomSensitivity,
    setAutostart,
    setShowInTray,
  } = useSettings();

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

  function handleThemeChange(event: Event): void {
    const target = event.currentTarget as HTMLSelectElement;
    setTheme(target.value as ThemeSetting);
  }

  function handleTabNamePattern(event: Event): void {
    const target = event.currentTarget as HTMLInputElement;
    setTabNamePattern(target.value);
  }

  function handleZoomSensitivity(event: Event): void {
    const target = event.currentTarget as HTMLInputElement;
    setZoomSensitivity(Number(target.value));
  }

  function handleToggleAutoCopy(event: Event): void {
    const target = event.currentTarget as HTMLInputElement;
    setAutoCopyOnClose(target.checked);
  }

  function handleToggleAutostart(event: Event): void {
    const target = event.currentTarget as HTMLInputElement;
    setAutostart(target.checked);
  }

  function handleToggleShowInTray(event: Event): void {
    const target = event.currentTarget as HTMLInputElement;
    setShowInTray(target.checked);
  }

  function handleBackdropClick(event: MouseEvent): void {
    if (event.target !== event.currentTarget) {
      return;
    }

    onClose?.();
  }

  function onKeydown(event: KeyboardEvent): void {
    if (event.key === "Escape") {
      onClose?.();
    }
  }

  onMount(() => {
    document.addEventListener("keydown", onKeydown);
    return () => {
      document.removeEventListener("keydown", onKeydown);
    };
  });
</script>

<div class="settings-backdrop" use:portal onclick={handleBackdropClick}>
  <div
    class="settings-dialog"
    role="dialog"
    aria-modal="true"
    aria-labelledby="settings-title"
  >
    <div class="settings-dialog__header">
      <h2 id="settings-title" class="settings-dialog__title">Settings</h2>
      <button
        class="settings-dialog__close"
        aria-label="Close settings"
        onclick={() => onClose?.()}
      >
        &times;
      </button>
    </div>

    <section class="settings-section">
      <h3 class="settings-section__heading">Display</h3>

      <label class="settings-field">
        <span class="settings-field__label">Theme</span>
        <select
          class="settings-field__select"
          value={$theme}
          onchange={handleThemeChange}
        >
          <option value="light">Light</option>
          <option value="dark">Dark</option>
          <option value="system">System</option>
        </select>
      </label>

      <label class="settings-field">
        <span class="settings-field__label">
          Zoom sensitivity ({$zoomSensitivity})
        </span>
        <input
          type="range"
          class="settings-field__slider"
          min="1"
          max="5"
          value={$zoomSensitivity}
          oninput={handleZoomSensitivity}
        />
      </label>
    </section>

    <section class="settings-section">
      <h3 class="settings-section__heading">Behavior</h3>

      <label class="settings-field settings-field--toggle">
        <span class="settings-field__label">Auto-copy on close</span>
        <input
          type="checkbox"
          class="settings-field__checkbox"
          checked={$autoCopyOnClose}
          onchange={handleToggleAutoCopy}
        />
      </label>
    </section>

    <section class="settings-section">
      <h3 class="settings-section__heading">Advanced</h3>

      <label class="settings-field">
        <span class="settings-field__label">Tab name pattern</span>
        <input
          type="text"
          class="settings-field__input"
          value={$tabNamePattern}
          oninput={handleTabNamePattern}
        />
      </label>
    </section>

    <section class="settings-section">
      <h3 class="settings-section__heading">System</h3>

      <div class="settings-field">
        <span class="settings-field__label">Global hotkey</span>
        <span class="settings-field__value">{$hotkey}</span>
      </div>

      <label class="settings-field settings-field--toggle">
        <span class="settings-field__label">Launch at login</span>
        <input
          type="checkbox"
          class="settings-field__checkbox"
          checked={$autostart}
          onchange={handleToggleAutostart}
        />
      </label>

      <label class="settings-field settings-field--toggle">
        <span class="settings-field__label">Show in system tray</span>
        <input
          type="checkbox"
          class="settings-field__checkbox"
          checked={$showInTray}
          onchange={handleToggleShowInTray}
        />
      </label>
    </section>
  </div>
</div>

<style>
  .settings-backdrop {
    position: fixed;
    inset: 0;
    background: var(--overlay-backdrop);
    display: flex;
    align-items: center;
    justify-content: center;
    z-index: 1000;
  }

  .settings-dialog {
    background: var(--surface-elevated);
    border-radius: 12px;
    padding: 0;
    max-width: 480px;
    width: 90%;
    max-height: 85vh;
    overflow-y: auto;
    box-shadow: var(--shadow-lg);
  }

  .settings-dialog__header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 20px 24px 12px;
    border-bottom: 1px solid var(--border-subtle);
  }

  .settings-dialog__title {
    font-size: 18px;
    font-weight: 600;
    color: var(--text-primary);
    margin: 0;
  }

  .settings-dialog__close {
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

  .settings-dialog__close:hover {
    background: var(--surface-panel);
    color: var(--text-primary);
  }

  .settings-section {
    padding: 16px 24px;
    border-bottom: 1px solid var(--border-subtle);
  }

  .settings-section:last-child {
    border-bottom: none;
  }

  .settings-section__heading {
    font-size: 12px;
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.06em;
    color: var(--text-secondary);
    margin: 0 0 12px;
  }

  .settings-field {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding: 8px 0;
    font-size: 14px;
    color: var(--text-primary);
  }

  .settings-field--toggle {
    align-items: center;
  }

  .settings-field__label {
    color: var(--text-secondary);
  }

  .settings-field__value {
    color: var(--text-primary);
    font-weight: 500;
  }

  .settings-field__input,
  .settings-field__select {
    background: var(--surface-panel);
    border: 1px solid var(--border-default);
    border-radius: 6px;
    padding: 6px 8px;
    color: var(--text-primary);
    font-size: 13px;
    min-width: 140px;
  }

  .settings-field__slider {
    width: 160px;
  }

  .settings-field__checkbox {
    width: 16px;
    height: 16px;
    accent-color: var(--interactive-default);
  }
</style>
