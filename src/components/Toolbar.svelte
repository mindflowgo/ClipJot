<script lang="ts">
  import type { ToolId } from "../types/tools";
  import { useToolStore } from "../composables/useToolStore";
  import ToolButton from "./ToolButton.svelte";
  import ActionButton from "./ActionButton.svelte";
  import {
    MousePointer2,
    Pen,
    Pencil,
    Highlighter,
    Eraser,
    MoveUpRight,
    Minus,
    Square,
    Circle,
    Hash,
    Type,
    ShieldOff,
    Crop,
    Undo2,
    Redo2,
    Copy,
    Save,
    RefreshCw,
    CopyPlus,
    Settings,
  } from "@lucide/svelte";

  interface ToolDef {
    id: ToolId;
    icon: any;
    label: string;
  }

  type ToolEntry = ToolDef | { id: "separator" };

  const tools: ToolEntry[] = [
    { id: "select", icon: MousePointer2, label: "Selection (S)" },
    { id: "separator" },
    { id: "pen", icon: Pen, label: "Pen (P)" },
    { id: "pencil", icon: Pencil, label: "Pencil (I)" },
    { id: "marker", icon: Highlighter, label: "Marker (M)" },
    { id: "eraser", icon: Eraser, label: "Eraser (E)" },
    { id: "separator" },
    { id: "arrow", icon: MoveUpRight, label: "Arrow (A)" },
    { id: "line", icon: Minus, label: "Line (L)" },
    { id: "rect", icon: Square, label: "Rectangle (R)" },
    { id: "ellipse", icon: Circle, label: "Circle (C)" },
    { id: "callout", icon: Hash, label: "Callout (O)" },
    { id: "text", icon: Type, label: "Text (T)" },
    { id: "redact", icon: ShieldOff, label: "Redact (D)" },
    { id: "separator" },
    { id: "crop", icon: Crop, label: "Crop (P)" },
  ];

  const {
    canUndo = false,
    canRedo = false,
    onUndo,
    onRedo,
    onCopy,
    onSave,
    onRefresh,
    onDuplicate,
    onSettings,
  } = $props<{
    canUndo?: boolean;
    canRedo?: boolean;
    onUndo?: () => void;
    onRedo?: () => void;
    onCopy?: () => void;
    onSave?: () => void;
    onRefresh?: () => void;
    onDuplicate?: () => void;
    onSettings?: () => void;
  }>();

  const { activeTool, setTool } = useToolStore();

  function isSeparator(entry: ToolEntry): entry is { id: "separator" } {
    return entry.id === "separator";
  }

  function asTool(entry: ToolEntry): ToolDef {
    return entry as ToolDef;
  }

  function handleToolSelect(toolId: ToolId): void {
    setTool(toolId);
  }
</script>

<div class="toolbar" role="toolbar" aria-label="Main toolbar">
  <div class="toolbar__tools" role="group" aria-label="Drawing tools">
    {#each tools as tool, index (index)}
      {#if isSeparator(tool)}
        <div class="toolbar__divider" role="separator"></div>
      {:else}
        <ToolButton
          toolId={asTool(tool).id}
          icon={asTool(tool).icon}
          label={asTool(tool).label}
          isActive={$activeTool === asTool(tool).id}
          onSelect={handleToolSelect}
        />
      {/if}
    {/each}
  </div>

  <div class="toolbar__spacer"></div>

  <div class="toolbar__actions" role="group" aria-label="Actions">
    <ActionButton
      icon={Undo2}
      label="Undo (⌘Z)"
      disabled={!canUndo}
      onClick={onUndo}
    />
    <ActionButton
      icon={Redo2}
      label="Redo (⌘⇧Z)"
      disabled={!canRedo}
      onClick={onRedo}
    />

    <div class="toolbar__divider" role="separator"></div>

    <ActionButton
      icon={Copy}
      label="Copy to clipboard (⌘C)"
      onClick={onCopy}
    />
    <ActionButton
      icon={Save}
      label="Save to file (⌘S)"
      onClick={onSave}
    />

    <div class="toolbar__divider" role="separator"></div>

    <ActionButton
      icon={RefreshCw}
      label="Refresh clipboard"
      onClick={onRefresh}
    />
    <ActionButton
      icon={CopyPlus}
      label="Duplicate tab (⌘D)"
      onClick={onDuplicate}
    />

    <div class="toolbar__divider" role="separator"></div>

    <ActionButton
      icon={Settings}
      label="Settings (⌘,)"
      onClick={onSettings}
    />
  </div>
</div>

<style>
  .toolbar {
    display: flex;
    align-items: center;
    gap: 4px;
    flex-shrink: 0;
    height: 44px;
    padding: 4px 8px;
    background: var(--surface-panel);
    border-bottom: 1px solid var(--border-subtle);
  }

  .toolbar__tools {
    display: flex;
    align-items: center;
    gap: 2px;
  }

  .toolbar__spacer {
    flex: 1;
  }

  .toolbar__actions {
    display: flex;
    align-items: center;
    gap: 2px;
  }

  .toolbar__divider {
    width: 1px;
    height: 20px;
    margin: 0 4px;
    background: var(--border-default);
  }
</style>
