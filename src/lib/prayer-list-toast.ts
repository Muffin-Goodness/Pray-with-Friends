import { toast } from "sonner";
import type { DailySave } from "./daily-list";
import { usePrayerStore } from "./store";

export function toastPrayerListRemoval(prayerId: string, onUndo?: () => void) {
  const state = usePrayerStore.getState();
  const index = state.dailySaves.findIndex((s) => s.prayerId === prayerId);
  const save: DailySave | null = index >= 0 ? { ...state.dailySaves[index]! } : null;
  const addedHidden = !state.dailyHidden.includes(prayerId);
  state.removeFromDaily(prayerId);
  toast("Removed from prayer list", {
    duration: 5000,
    action: {
      label: "Undo",
      onClick: () => {
        usePrayerStore.getState().restoreDailyRemoval({ prayerId, save, index, addedHidden });
        onUndo?.();
      },
    },
  });
}
