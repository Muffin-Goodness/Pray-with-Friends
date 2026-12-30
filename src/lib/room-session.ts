export type RoomPhase = "card" | "offer" | "done";

export type RoomSession = {
  queueIds: string[];
  index: number;
  seen: string[];
  phase: RoomPhase;
  fromDaily: boolean;
  dailyCount?: number;
};

let session: RoomSession | null = null;

export function stashRoomSession(next: RoomSession) {
  session = next;
}

export function hasRoomSession() {
  return session != null;
}

export function takeRoomSession() {
  const current = session;
  session = null;
  return current;
}
