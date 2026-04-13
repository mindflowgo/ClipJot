<script lang="ts">
  import { onMount } from "svelte";
  import { invoke, isTauri } from "@tauri-apps/api/core";
  import TabBar from "./TabBar.svelte";
  import Toolbar from "./Toolbar.svelte";
  import SubToolbar from "./SubToolbar.svelte";
  import CanvasViewport from "./CanvasViewport.svelte";
  import SettingsDialog from "./SettingsDialog.svelte";
  import ToastNotification from "./ToastNotification.svelte";
  import { useTabStore } from "../composables/useTabStore";
  import { useToast } from "../composables/useToast";
  import { readClipboardImage } from "../composables/useClipboard";
  import {
    copyTabToClipboard,
    downloadTabToBrowser,
    saveTabToFile,
  } from "../composables/useExport";
  import { useMenuEvents } from "../composables/useMenuEvents";
  import { useCopyStats } from "../composables/useCopyStats";
  import { useSelection } from "../composables/useSelection";
  import { useAnnotationStore } from "../composables/useAnnotationStore";
  import { useSettings } from "../composables/useSettings";

  interface CanvasViewportHandle {
    zoomIn: () => void;
    zoomOut: () => void;
    fitToWindow: () => void;
    applyPendingCrop: () => void;
    cancelPendingCrop: () => void;
  }

  const { showInTray } = useSettings();
  const {
    activeTab,
    clipboardTab,
    setActiveTab,
    updateClipboardImage,
    markTabCopied,
    duplicateActiveTab,
    requestCloseTab,
  } = useTabStore();
  const { toasts, success, error, dismiss } = useToast();
  const { hasSelection, selectedIds, deselect } = useSelection();
  const { increment: incrementCopyStats } = useCopyStats();

  let showSettings = $state(false);
  let cropPending = $state(false);
  let fitToWindowApplied = $state(true);
  let canvasViewportRef = $state<CanvasViewportHandle | null>(null);
  let canUndo = $state(false);
  let canRedo = $state(false);

  const isClipboardActive = $derived($activeTab?.type === "clipboard");

  $effect(() => {
    const tab = $activeTab;
    canUndo = tab?.undoRedo.canUndo.value ?? false;

    if (!tab) {
      return;
    }

    return tab.undoRedo.canUndo.subscribe((value) => {
      canUndo = value;
    });
  });

  $effect(() => {
    const tab = $activeTab;
    canRedo = tab?.undoRedo.canRedo.value ?? false;

    if (!tab) {
      return;
    }

    return tab.undoRedo.canRedo.subscribe((value) => {
      canRedo = value;
    });
  });

  function setMenuItemEnabled(id: string, enabled: boolean): void {
    if (!isTauri()) {
      return;
    }

    void invoke("set_menu_item_enabled", { id, enabled }).catch(() => {
      // no-op outside Tauri
    });
  }

  $effect(() => {
    setMenuItemEnabled("undo", canUndo);
  });

  $effect(() => {
    setMenuItemEnabled("redo", canRedo);
  });

  $effect(() => {
    setMenuItemEnabled("delete", $hasSelection);
  });

  $effect(() => {
    setMenuItemEnabled("close-tab", !isClipboardActive);
  });

  $effect(() => {
    setMenuItemEnabled("fit-to-window", !fitToWindowApplied);
  });

  function toggleSettings(): void {
    showSettings = !showSettings;
  }

  function handleOpenSettings(): void {
    toggleSettings();
  }

  onMount(() => {
    let destroyed = false;
    let unlistenMenu: (() => void) | undefined;

    if (isTauri()) {
      void invoke("set_tray_mode", { enabled: $showInTray }).catch(() => {
        // no-op outside Tauri
      });
    }

    window.addEventListener("open-settings", handleOpenSettings);

    void useMenuEvents({
      onUndo: handleUndo,
      onRedo: handleRedo,
      onCopy: handleCopy,
      onSave: handleSave,
      onDelete: handleDelete,
      onCloseTab: () => {
        void handleCloseTab();
      },
      onZoomIn: () => canvasViewportRef?.zoomIn(),
      onZoomOut: () => canvasViewportRef?.zoomOut(),
      onFitToWindow: () => canvasViewportRef?.fitToWindow(),
      onSettings: toggleSettings,
    }).then((cleanup) => {
      if (destroyed) {
        cleanup();
      } else {
        unlistenMenu = cleanup;
      }
    });

    return () => {
      destroyed = true;
      window.removeEventListener("open-settings", handleOpenSettings);
      unlistenMenu?.();
    };
  });

  async function handleCopy(): Promise<void> {
    const tab = $activeTab;
    if (!tab?.imageUrl) {
      error("Nothing to copy");
      return;
    }

    try {
      await copyTabToClipboard(tab);
      markTabCopied(tab.id);
      success("Copied to clipboard");
      incrementCopyStats();
    } catch {
      error("Copy failed");
    }
  }

  async function handleSave(): Promise<void> {
    const tab = $activeTab;
    if (!tab?.imageUrl) {
      return;
    }

    try {
      const defaultName = `${tab.name.replace(/[/:]/g, "-")}.png`;
      if (isTauri()) {
        const { save } = await import("@tauri-apps/plugin-dialog");
        const path = await save({
          defaultPath: defaultName,
          filters: [{ name: "PNG Image", extensions: ["png"] }],
        });

        if (!path) {
          return;
        }

        await saveTabToFile(tab, path);
      } else {
        await downloadTabToBrowser(tab, defaultName);
      }

      success("Saved");
      incrementCopyStats();
    } catch (saveError) {
      console.error("[ClipJot] Save failed:", saveError);
      error("Save failed");
    }
  }

  function handleUndo(): void {
    $activeTab?.undoRedo.undo();
  }

  function handleRedo(): void {
    $activeTab?.undoRedo.redo();
  }

  function handleDelete(): void {
    const tab = $activeTab;
    if (!tab || $selectedIds.size === 0) {
      return;
    }

    const store = useAnnotationStore(tab.annotationState);
    for (const id of $selectedIds) {
      store.removeAnnotation(id);
    }
    deselect();
  }

  async function handleCloseTab(): Promise<void> {
    const tab = $activeTab;
    if (!tab || tab.type === "clipboard") {
      return;
    }

    await requestCloseTab(tab.id);
  }

  async function handleRefresh(): Promise<void> {
    try {
      const image = await readClipboardImage();
      if (!image) {
        error("No image in clipboard");
        return;
      }

      updateClipboardImage(image.url, image.width, image.height);
      if ($clipboardTab) {
        setActiveTab($clipboardTab.id);
      }
      success("Clipboard refreshed");
    } catch {
      error("Failed to read clipboard");
    }
  }

  function handleDuplicate(): void {
    void duplicateActiveTab();
  }

  function handleCropApply(): void {
    canvasViewportRef?.applyPendingCrop();
  }

  function handleCropCancel(): void {
    canvasViewportRef?.cancelPendingCrop();
  }
</script>

<div class="app-shell">
  <TabBar />
  <Toolbar
    {canUndo}
    {canRedo}
    onCopy={() => void handleCopy()}
    onSave={() => void handleSave()}
    onUndo={handleUndo}
    onRedo={handleRedo}
    onRefresh={() => void handleRefresh()}
    onDuplicate={handleDuplicate}
    onSettings={toggleSettings}
  />
  <SubToolbar
    {cropPending}
    onCropApply={handleCropApply}
    onCropCancel={handleCropCancel}
  />
  <CanvasViewport
    bind:this={canvasViewportRef}
    onCropPendingChange={(pending) => {
      cropPending = pending;
    }}
    onFitToWindowChange={(isFit) => {
      fitToWindowApplied = isFit;
    }}
  />

  {#if showSettings}
    <SettingsDialog onClose={() => (showSettings = false)} />
  {/if}

  {#each $toasts as toast (toast.id)}
    <ToastNotification
      message={toast.message}
      type={toast.type}
      duration={toast.duration}
      onDismiss={() => dismiss(toast.id)}
    />
  {/each}
</div>

<style>
  .app-shell {
    display: flex;
    flex-direction: column;
    height: 100vh;
    width: 100vw;
    overflow: hidden;
    background: var(--surface-app);
    color: var(--text-primary);
  }
</style>
