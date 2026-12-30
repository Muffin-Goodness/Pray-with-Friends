import { createJSONStorage } from "zustand/middleware";

/** Saved data must not be replaced by the default viewer before it has been loaded. */
let allowWrite = false;

export function allowPersistWrites() {
  allowWrite = true;
}

export function createGatedStorage() {
  const memory = createJSONStorage(() => localStorage);
  if (!memory) return undefined;
  return {
    getItem: (name: string) => memory.getItem(name),
    setItem: (name: string, value: Parameters<typeof memory.setItem>[1]) => {
      if (!allowWrite) return;
      return memory.setItem(name, value);
    },
    removeItem: (name: string) => memory.removeItem(name),
  };
}
