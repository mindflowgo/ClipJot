let selectionLockCount = 0;
let previousUserSelect = "";
let previousWebkitUserSelect = "";

function preventSelectStart(event: Event): void {
  event.preventDefault();
}

export function disableNativeSelection(): void {
  if (typeof document === "undefined") {
    return;
  }

  selectionLockCount += 1;
  if (selectionLockCount !== 1) {
    return;
  }

  const root = document.documentElement;
  previousUserSelect = root.style.userSelect;
  previousWebkitUserSelect = root.style.webkitUserSelect;

  root.style.userSelect = "none";
  root.style.webkitUserSelect = "none";

  document.addEventListener("selectstart", preventSelectStart, true);
  window.getSelection()?.removeAllRanges();
}

export function restoreNativeSelection(): void {
  if (typeof document === "undefined" || selectionLockCount === 0) {
    return;
  }

  selectionLockCount -= 1;
  if (selectionLockCount > 0) {
    return;
  }

  const root = document.documentElement;
  root.style.userSelect = previousUserSelect;
  root.style.webkitUserSelect = previousWebkitUserSelect;

  document.removeEventListener("selectstart", preventSelectStart, true);
}
