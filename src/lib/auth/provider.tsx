import { useEffect, type ReactNode } from "react";
import { supabase } from "@/lib/supabase";
import { usePrayerStore } from "@/lib/store";

/**
 * Root auth sync provider mounted in `src/routes/__root.tsx`.
 * Keeps Zustand `currentUserId` aligned with Supabase Auth (`null` when signed out).
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  useEffect(() => {
    let active = true;

    const syncUser = (userId: string | null) => {
      if (!active) return;
      const state = usePrayerStore.getState() as {
        setCurrentUserId?: (id: string | null) => void;
      };
      if (typeof state.setCurrentUserId === "function") {
        state.setCurrentUserId(userId);
      } else {
        usePrayerStore.setState({ currentUserId: userId ?? "" });
      }
    };

    supabase.auth.getSession().then(({ data }) => {
      syncUser(data.session?.user?.id ?? null);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      syncUser(session?.user?.id ?? null);
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  return <>{children}</>;
}
