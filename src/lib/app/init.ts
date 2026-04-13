import { useSettings } from "../../composables/useSettings";
import { useGlobalHotkey } from "../../composables/useGlobalHotkey";
import { useKeyboard } from "../../composables/useKeyboard";
import { readClipboardImage } from "../../composables/useClipboard";
import { useTabStore } from "../../composables/useTabStore";
import { isTauri } from "@tauri-apps/api/core";

let initialized = false;

export function ensureSettingsLoaded(): void {
  useSettings();
}

async function loadClipboardWithRetry(
  attempts = 3,
  delayMs = 200,
): Promise<void> {
  const { updateClipboardImage } = useTabStore();
  for (let i = 0; i < attempts; i++) {
    const image = await readClipboardImage();
    if (image) {
      updateClipboardImage(image.url, image.width, image.height);
      return;
    }
    if (i < attempts - 1) {
      await new Promise((resolve) => setTimeout(resolve, delayMs * (i + 1)));
    }
  }
}

export async function initializeApp(): Promise<() => void> {
  if (initialized) {
    return () => {};
  }

  initialized = true;
  const settings = useSettings();
  const keyboard = useKeyboard();
  const { registerHotkey, unregisterHotkey } = useGlobalHotkey();
  const hotkey = settings.hotkey.value;

  if (isTauri()) {
    const registered = await registerHotkey(hotkey);
    if (!registered) {
      console.warn("Global hotkey registration failed — shortcut may be in use");
    }

    void loadClipboardWithRetry();
  }

  return () => {
    keyboard.destroy();
    initialized = false;
    if (isTauri()) {
      void unregisterHotkey(hotkey);
    }
  };
}
