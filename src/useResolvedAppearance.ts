import { useEffect, useState } from "react";
import { resolveAppearance, type ResolvedAppearance } from "./appearance";
import type { Preferences } from "./types";

function prefersDark(): boolean {
  return typeof window !== "undefined"
    && typeof window.matchMedia === "function"
    && window.matchMedia("(prefers-color-scheme: dark)").matches;
}

export function useResolvedAppearance(
  preferences: Pick<Preferences, "appearance" | "solarLatitude" | "solarLongitude">,
): ResolvedAppearance {
  const [systemDark, setSystemDark] = useState(prefersDark);
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return undefined;
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const update = () => setSystemDark(media.matches);
    update();
    media.addEventListener?.("change", update);
    return () => media.removeEventListener?.("change", update);
  }, []);

  useEffect(() => {
    if (preferences.appearance !== "solar") return undefined;
    setNow(new Date());
    const interval = window.setInterval(() => setNow(new Date()), 60_000);
    return () => window.clearInterval(interval);
  }, [preferences.appearance, preferences.solarLatitude, preferences.solarLongitude]);

  return resolveAppearance(preferences, now, systemDark);
}
