<script lang="ts">
  import { onMount } from "svelte";
  import "../assets/reset.css";
  import "../assets/flexoki.css";
  import "../assets/tokens.css";
  import { ensureSettingsLoaded, initializeApp } from "$lib/app/init";

  let { children } = $props();

  ensureSettingsLoaded();

  onMount(() => {
    let cleanup: (() => void) | undefined;

    void initializeApp().then((teardown) => {
      cleanup = teardown;
    });

    return () => {
      cleanup?.();
    };
  });
</script>

{@render children()}
