const KEY = "wexotv:theme";

// Light is the default (set on <html> by the layout). Restore a saved dark choice
// before the first paint, so dark-mode visitors never see a white flash.
export const THEME_BOOT_SCRIPT = `try{if(localStorage.getItem("${KEY}")==="dark")document.documentElement.dataset.theme="dark"}catch{}`;

export function toggleTheme() {
  const root = document.documentElement;
  const theme = root.dataset.theme === "light" ? "dark" : "light";
  root.dataset.theme = theme;
  try {
    localStorage.setItem(KEY, theme);
  } catch {
    // The theme still works for the open page when storage is blocked.
  }
}
