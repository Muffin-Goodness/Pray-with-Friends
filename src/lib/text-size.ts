export const TEXT_SIZE_KEY = "prayerx-text-size";

export type TextSize = "default" | "large" | "xl";

export function readTextSize(): TextSize {
  try {
    const stored = localStorage.getItem(TEXT_SIZE_KEY);
    if (stored === "large" || stored === "xl") return stored;
  } catch {
    /* private mode */
  }
  return "default";
}

export function applyTextSize(size: TextSize) {
  const next: TextSize = size === "large" || size === "xl" ? size : "default";
  document.documentElement.setAttribute("data-text", next);
  try {
    localStorage.setItem(TEXT_SIZE_KEY, next);
  } catch {
    /* ignore */
  }
  window.dispatchEvent(new Event("prayerx-text-size"));
}

export const TEXT_SIZE_BOOT = `(function(){try{var s=localStorage.getItem("${TEXT_SIZE_KEY}");if(s==="large"||s==="xl")document.documentElement.setAttribute("data-text",s);else document.documentElement.setAttribute("data-text","default")}catch(e){}})();`;
