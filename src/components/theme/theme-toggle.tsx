import { Moon, Sun } from "lucide-react";
import { useEffect, useLayoutEffect, useState } from "react";
import { applyTheme, readTheme, type ThemeName } from "@/lib/theme";
import { cn } from "@/lib/utils";

export function ThemeBoot() {
  useLayoutEffect(() => {
    document.documentElement.setAttribute("data-theme", readTheme());
  }, []);
  return null;
}

function useTheme() {
  const [theme, setTheme] = useState<ThemeName>("light");
  useEffect(() => {
    const sync = () => setTheme(readTheme());
    sync();
    window.addEventListener("prayerx-theme", sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener("prayerx-theme", sync);
      window.removeEventListener("storage", sync);
    };
  }, []);
  return [theme, (next: ThemeName) => {
    applyTheme(next);
    setTheme(next);
  }] as const;
}

/** Desktop sidebar: Light | Dark, gold on the selected side. */
export function ThemePill() {
  const [theme, setTheme] = useTheme();
  return (
    <div
      role="group"
      aria-label="Color theme"
      className="theme-pill inline-flex h-7 shrink-0 items-center rounded-full border border-[#D9A92A]/80 bg-black/15 p-0.5"
    >
      <ThemeSide
        label="Light"
        selected={theme === "light"}
        onClick={() => setTheme("light")}
        icon={<Sun className="size-3.5" strokeWidth={2.2} />}
      />
      <ThemeSide
        label="Dark"
        selected={theme === "dark"}
        onClick={() => setTheme("dark")}
        icon={<Moon className="size-3.5" strokeWidth={2.2} />}
      />
    </div>
  );
}

function ThemeSide({
  label,
  selected,
  onClick,
  icon,
}: {
  label: string;
  selected: boolean;
  onClick: () => void;
  icon: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={cn(
        "flex h-6 items-center gap-1 rounded-full px-1 text-[11px] font-bold leading-none xl:px-2",
        selected
          ? "border border-[#D9A92A] bg-[#F6CC46] text-[#3A2A05]"
          : "border border-transparent text-cream/90",
      )}
    >
      {icon}
      <span className="hidden xl:inline">{label}</span>
    </button>
  );
}

/** Mobile header: moon in Light, sun in Nighttime. */
export function ThemeIconButton({ className }: { className?: string }) {
  const [theme, setTheme] = useTheme();
  const dark = theme === "dark";
  return (
    <button
      type="button"
      aria-label={dark ? "Switch to light view" : "Switch to nighttime view"}
      title={dark ? "Light view" : "Nighttime view"}
      onClick={() => setTheme(dark ? "light" : "dark")}
      className={cn(
        "flex size-10 shrink-0 items-center justify-center rounded-full text-fg hover:bg-hover",
        className,
      )}
    >
      {dark ? <Sun className="size-6" strokeWidth={1.8} /> : <Moon className="size-6" strokeWidth={1.8} />}
    </button>
  );
}
