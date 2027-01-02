import { create } from "zustand";
import { persist } from "zustand/middleware";
import { createGatedStorage } from "./persist-gate";
import { canCommentOnPrayer, canCommentOnPublicPrayer, prayerGroupIds, prayerIncludesPublic } from "./social";
import {
  defaultHabit,
  dismissPrompt,
  notePrayed,
  reconcileHabit,
  dateKey,
  markPrayedToday,
  bumpPrayedTodayCount,
  nudgeDue,
  EVENING_NUDGE_BODY,
  personalDoveNote,
  type DailyGoal,
  type HabitState,
} from "./dove";
import { seedDailySaves, type DailyCadence, type DailySave } from "./daily-list";
import { creditDailyBadges, withGoalEncouragement } from "./daily-goal";
import { addPrayMark, dropLatestPrayMark, type PrayMark } from "./top-prayers";
import { upgradeYearRibbon, type RibbonTier } from "./honors";
import { answeredTierAt, answeredWitnessStats } from "./accolades";
import { isHiddenId } from "./hidden";
import { inMyPeople } from "./my-people";
import { createSeed, SEED_VERSION, CURRENT_USER_ID, defaultGroupLeaders, defaultGroupMemberships, type SeedState } from "./seed";
import { churchesForUser } from "./churches";
import { setMembershipReader, isGroupMember } from "./group-access";
import { isSealedGroup, isWarriorContentId, PRAYER_WARRIORS_ALT_ID, PRAYER_WARRIORS_ID } from "./prayer-warriors";
import { PRAY_COOLDOWN_MS, userPrayCount } from "./pray";
import { setPraySound } from "./pray-chime";
import { newId } from "./format";
import type { Prayer, Scripture, User, Visibility, FollowRequest, PrayerChainSlot } from "./types";

function rememberDaily(
  saves: DailySave[],
  hidden: string[],
  prayerId: string,
  pin: boolean,
  cadence?: DailyCadence,
): { dailySaves: DailySave[]; dailyHidden: string[] } {
  const dailyHidden = hidden.filter((id) => id !== prayerId);
  const existing = saves.find((s) => s.prayerId === prayerId);
  if (!existing) {
    return {
      dailyHidden,
      dailySaves: [
        ...saves,
        { prayerId, cadence: cadence ?? "daily", anchor: new Date().toISOString(), pinned: pin },
      ],
    };
  }
  return {
    dailyHidden,
    dailySaves: saves.map((s) =>
      s.prayerId !== prayerId
        ? s
        : {
            ...s,
            cadence: cadence ?? s.cadence,
            pinned: s.pinned || pin,
            anchor: cadence && cadence !== s.cadence ? new Date().toISOString() : s.anchor,
          },
    ),
  };
}

function notifyPrayedPeople(
  state: { notifications: SeedState["notifications"]; currentUserId: string; prayedByMe: string[] },
  prayer: Prayer,
  type: "update" | "answered",
) {
  const ids = new Set(Object.keys(prayer.prayedBy ?? {}));
  if (state.prayedByMe.includes(prayer.id)) ids.add(state.currentUserId);
  const notes = [...state.notifications];
  const createdAt = new Date().toISOString();
  for (const id of ids) {
    if (!id || id === prayer.authorId || isHiddenId(id)) continue;
    notes.unshift({
      id: newId("n"),
      type,
      actorId: prayer.authorId,
      recipientId: id,
      prayerId: prayer.id,
      createdAt,
      read: false,
    });
  }
  return notes;
}

function dropDaily(saves: DailySave[], prayerId: string): DailySave[] {
  return saves.filter((s) => s.prayerId !== prayerId);
}

function bumpPrayersPrayed(users: User[], userId: string): User[] {
  return users.map((u) =>
    u.id === userId ? { ...u, prayersPrayed: (u?.prayersPrayed ?? 0) + 1 } : u,
  );
}

export type ComposePayload = {
  text: string;
  scripture?: Scripture;
  replyToId?: string;
  communityId?: string;
  visibility?: Visibility;
  alsoPublic?: boolean;
  replyGroupId?: string;
  urgent?: boolean;
};

type UiState = {
  composeOpen: boolean;
  replyToId: string | null;
  replyGroupId: string | null;
  composeCommunityId: string | null;
  editingPrayerId: string | null;
  updateComposerFor: string | null;
  shareImage: { text: string; author: string; date: string } | null;
  editHistoryFor: string | null;
  shortcutsOpen: boolean;
  prayerRoomOpen: boolean;
  accoladesOpen: boolean;
  celebration: RibbonTier | null;
  habit: HabitState;
  prayMarks: PrayMark[];
  heartedByMe: string[];
  commentHeartedByMe: string[];
  soundOn: boolean;
  /** Group ids hidden from Communities, keyed by user id. Membership is unchanged. */
  hiddenGroupsByUser: Record<string, string[]>;
};

type Actions = {
  togglePray: (prayerId: string) => number;
  toggleHeart: (prayerId: string) => void;
  toggleCommentHeart: (prayerId: string) => void;
  toggleStar: (prayerId: string) => void;
  toggleFollow: (userId: string) => void;
  approveFollowRequest: (fromId: string) => void;
  declineFollowRequest: (fromId: string) => void;
  toggleJoin: (communityId: string) => void;
  compose: (payload: ComposePayload) => string | null;
  deletePrayer: (prayerId: string) => void;
  deletePrayerUpdate: (prayerId: string, updateId: string) => void;
  markNotificationsRead: () => void;
  updateProfile: (
    patch: Partial<
      Pick<User, "name" | "bio" | "location" | "photoUrl" | "showPhotoOnPublic" | "showFullNameOnPublic" | "privateAccount" | "commentPolicy">
    >,
  ) => void;
  openCompose: (replyToId?: string, replyGroupId?: string, communityId?: string) => void;
  closeCompose: () => void;
  openPrayerRoom: () => void;
  closePrayerRoom: () => void;
  setAccoladesOpen: (open: boolean) => void;
  setCelebration: (tier: RibbonTier | null) => void;
  markPrayed: (prayerId: string) => void;
  reportPrayer: (prayerId: string, reason: "harmful" | "gossip" | "other", note?: string) => void;
  setShortcutsOpen: (open: boolean) => void;
  resetDemo: () => void;
  syncDove: () => void;
  dismissDove: () => void;
  dismissGoalNote: () => void;
  dismissPersonalNote: () => void;
  dismissStreakReset: () => void;
  setDailyGoal: (goal: DailyGoal) => void;
  setDoveReminder: (enabled: boolean, time?: string) => void;
  fireDoveReminder: () => void;
  setEveningNudge: (enabled: boolean, time?: string) => void;
  fireEveningNudge: () => void;
  previewDoveNudge: () => void;
  setSoundOn: (on: boolean) => void;
  setDailyCadence: (prayerId: string, cadence: DailyCadence) => void;
  removeFromDaily: (prayerId: string) => void;
  restoreDailyRemoval: (removal: {
    prayerId: string;
    save: DailySave | null;
    index: number;
    addedHidden: boolean;
  }) => void;
  markAnswered: (prayerId: string) => void;
  addPrayerUpdate: (prayerId: string, text: string, marksAnswered: boolean) => void;
  setUpdateAnswered: (prayerId: string, updateId: string, answered: boolean) => void;
  editPrayer: (
    prayerId: string,
    patch: { text: string; visibility: Visibility; communityId?: string; alsoPublic?: boolean; urgent: boolean },
  ) => void;
  openEditPrayer: (prayerId: string) => void;
  openUpdateComposer: (prayerId: string) => void;
  closeUpdateComposer: () => void;
  setShareImage: (request: { text: string; author: string; date: string } | null) => void;
  openEditHistory: (prayerId: string | null) => void;
  markScopeSeen: (scope: "home" | string) => void;
  muteUrgent: (userId: string) => void;
  unmuteUrgent: (userId: string) => void;
  toggleBoost: (prayerId: string) => void;
  createGroup: (name: string, kind: NonNullable<import("./types").Community["kind"]>) => string;
  saveGroupProfile: (groupId: string, patch: { name?: string; image?: string }) => boolean;
  addGroupMember: (groupId: string, userId: string) => void;
  removeGroupMember: (groupId: string, userId: string) => void;
  setGroupOrder: (ids: string[]) => void;
  setDiscoverPublic: (on: boolean) => void;
  hideGroup: (groupId: string) => void;
  unhideGroup: (groupId: string) => void;
  createPrayerChain: (input: { prayerId: string; groupId: string; date: string; slots: PrayerChainSlot[] }) => void;
  claimChainSlot: (chainId: string, hour: number) => void;
  leaveChainSlot: (chainId: string, hour: number) => void;
};

function seedHabit(habit?: HabitState): HabitState {
  const base = { ...defaultHabit(), ...(habit ?? {}) };
  const lifetimeDays = Math.max(base.lifetimeDays ?? 0, base.bestStreak ?? 0, base.streak ?? 0);
  return {
    ...base,
    streak: 0,
    lifetimeDays,
    ribbons: base.ribbons ?? [],
    graceUsed: base.graceUsed ?? 0,
    graceMonth: base.graceMonth ?? null,
    graceAllowance: !base.graceAllowance || base.graceAllowance === 4 ? 5 : base.graceAllowance,
    graceChecked: base.graceChecked ?? null,
  };
}

const REMOVED_ACCOUNT_IDS = new Set(["u_anatoly"]);

function isRemovedAccount(user?: { id?: string; handle?: string; name?: string } | null) {
  if (!user) return false;
  // Brandon stays in saved data so Prayer Warriors can show him. He stays hidden everywhere else.
  if (!user || user?.id === "u_brandon") return false;
  const handle = (user?.handle ?? "")?.trim().toLowerCase();
  const name = (user?.name ?? "")?.trim().toLowerCase();
  return (
    REMOVED_ACCOUNT_IDS.has(user?.id ?? "") ||
    handle === "brandonbiggs" ||
    handle === "blakebennett" ||
    handle === "anatoly" ||
    name === "brandon biggs" ||
    name === "blake bennett" ||
    name === "anatoly"
  );
}

/** Drop this account's name from leftover copy without deleting the host prayer. */
function scrubRemovedName(text: string) {
  if (!/brandon biggs|brandonbiggs|blake bennett|blakebennett/i.test(text)) return text;
  return text
    .replace(/@brandonbiggs\b/gi, "")
    .replace(/\bbrandonbiggs\b/gi, "")
    .replace(/\bBrandon Biggs\b/g, "")
    .replace(/@blakebennett\b/gi, "")
    .replace(/\bblakebennett\b/gi, "")
    .replace(/\bBlake Bennett\b/g, "")
    .replace(/[ \t]{2,}/g, " ")
    .replace(/[ \t]+([,.;:!?])/g, "$1")
    .trim();
}

function resolveWarriorGroupId(communities: { id: string; name?: string }[]): string {
  if (communities.some((c) => c.id === PRAYER_WARRIORS_ID)) return PRAYER_WARRIORS_ID;
  if (communities.some((c) => c.id === PRAYER_WARRIORS_ALT_ID)) return PRAYER_WARRIORS_ALT_ID;
  const conflict = communities.some(
    (c) => !isSealedGroup(c.id) && (c.name ?? "")?.trim().toLowerCase() === "prayer warriors",
  );
  return conflict ? PRAYER_WARRIORS_ALT_ID : PRAYER_WARRIORS_ID;
}

function retargetWarriorPrayer(prayer: Prayer, groupId: string): Prayer {
  return {
    ...prayer,
    visibility: "group",
    communityId: groupId,
    groupIds: [groupId],
    alsoPublic: undefined,
    replyGroupId: prayer.replyToId ? groupId : undefined,
  };
}

function dropBrandonLink(id?: string | null) {
  return id === "u_brandon";
}

export type PrayerStore = SeedState & UiState & Actions;

export const usePrayerStore = create<PrayerStore>()(
  persist(
    (set, get) => ({
      ...createSeed(),
      composeOpen: false,
      replyToId: null,
      replyGroupId: null,
      composeCommunityId: null,
      editingPrayerId: null,
      updateComposerFor: null,
      shareImage: null,
      editHistoryFor: null,
      shortcutsOpen: false,
      prayerRoomOpen: false,
      accoladesOpen: false,
      celebration: null,
      habit: seedHabit(),
      prayMarks: [],
      heartedByMe: [],
      commentHeartedByMe: [],
      soundOn: true,
      hiddenGroupsByUser: {},

      toggleHeart: (prayerId) => {
        const state = get();
        const prayer = state.prayers.find((p) => p.id === prayerId);
        if (!prayer?.answered) return;
        const mine = state.heartedByMe ?? [];
        const on = mine.includes(prayerId);
        const heartedByMe = on ? mine.filter((id) => id !== prayerId) : [...mine, prayerId];
        set({
          heartedByMe,
          prayers: state.prayers.map((p) =>
            p.id === prayerId
              ? { ...p, heartCount: Math.max(0, (p.heartCount ?? 0) + (on ? -1 : 1)) }
              : p,
          ),
        });
      },

      toggleCommentHeart: (prayerId) => {
        const state = get();
        const prayer = state.prayers.find((p) => p.id === prayerId);
        if (!prayer?.replyToId || prayer.authorId === state.currentUserId) return;
        const mine = state.commentHeartedByMe ?? [];
        const on = mine.includes(prayerId);
        const commentHeartedByMe = on ? mine.filter((id) => id !== prayerId) : [...mine, prayerId];
        set({
          commentHeartedByMe,
          prayers: state.prayers.map((p) =>
            p.id === prayerId
              ? { ...p, heartCount: Math.max(0, (p.heartCount ?? 0) + (on ? -1 : 1)) }
              : p,
          ),
        });
      },

      togglePray: (prayerId) => {
        const state = get();
        const prayer = state.prayers.find((p) => p.id === prayerId);
        if (!prayer) return 0;
        markPrayedToday();
        const prev = userPrayCount(prayer, state.currentUserId, state.prayedByMe);
        const at = prayer.prayedAt?.[state.currentUserId];
        if (prev > 0 && at && Date.now() - new Date(at).getTime() < PRAY_COOLDOWN_MS) return prev;
        bumpPrayedTodayCount();
        const nextCount = prev + 1;
        const firstEver = prev === 0;
        const priorLog =
          prayer.prayedLog?.[state.currentUserId] ??
          (prayer.prayedAt?.[state.currentUserId] ? [prayer.prayedAt[state.currentUserId]!] : []);
        const now = new Date().toISOString();
        const keep =
          firstEver && !prayer.replyToId && !prayer.liftOfId
            ? rememberDaily(state.dailySaves, state.dailyHidden, prayerId, true)
            : null;
        const notify =
          firstEver && prayer.authorId !== state.currentUserId
            ? {
                notifications: [
                  {
                    id: newId("n"),
                    type: "prayed" as const,
                    actorId: state.currentUserId,
                    recipientId: prayer.authorId,
                    prayerId,
                    createdAt: now,
                    read: false,
                  },
                  ...state.notifications,
                ],
              }
            : null;
        const before = state.habit;
        const nextHabit = withGoalEncouragement(before, creditDailyBadges(notePrayed(before)));
        const first =
          firstEver && !prayer.replyToId && prayer.prayedCount === 0
            ? { firstToPray: (nextHabit.firstToPray ?? 0) + 1 }
            : null;
        const habitCore = first ? { ...nextHabit, ...first } : nextHabit;
        const offered = (state.users.find((u) => u.id === state.currentUserId)?.prayersPrayed ?? 0) + 1;
        const ribbon = upgradeYearRibbon(habitCore, offered);
        set({
          prayedByMe: state.prayedByMe.includes(prayerId)
            ? state.prayedByMe
            : [...state.prayedByMe, prayerId],
          prayers: state.prayers.map((p) =>
            p.id === prayerId
              ? {
                  ...p,
                  prayedCount: p.prayedCount + 1,
                  prayedBy: { ...p.prayedBy, [state.currentUserId]: nextCount },
                  prayedAt: { ...p.prayedAt, [state.currentUserId]: now },
                  prayedLog: { ...p.prayedLog, [state.currentUserId]: [...priorLog, now] },
                }
              : p,
          ),
          users: bumpPrayersPrayed(state.users, state.currentUserId),
          habit: {
            ...ribbon.habit,
            nudgeFiredOn: dateKey(),
            pending: ribbon.habit.pending === "nudge" ? null : ribbon.habit.pending,
          },
          celebration: ribbon.unlocked ?? state.celebration,
          prayMarks: addPrayMark(state.prayMarks ?? [], prayerId),
          livePraying: {
            ...(state.livePraying ?? {}),
            [prayerId]: { ...(state.livePraying?.[prayerId] ?? {}), [state.currentUserId]: Date.now() },
          },
          ...(keep ?? {}),
          ...(notify ?? {}),
        });
        return nextCount;
      },

      markPrayed: (prayerId) => {
        const already = get().prayedByMe.includes(prayerId);
        markPrayedToday();
        if (!already) bumpPrayedTodayCount();
        set((state) => {
          if (state.prayedByMe.includes(prayerId)) return state;
          const prayer = state.prayers.find((p) => p.id === prayerId);
          const keep =
            prayer && !prayer.replyToId && !prayer.liftOfId
              ? rememberDaily(state.dailySaves, state.dailyHidden, prayerId, true)
              : null;
          return {
            prayedByMe: [...state.prayedByMe, prayerId],
            prayers: state.prayers.map((p) =>
              p.id === prayerId ? { ...p, prayedCount: p.prayedCount + 1 } : p,
            ),
            users: bumpPrayersPrayed(state.users, state.currentUserId),
            habit: withGoalEncouragement(state.habit, creditDailyBadges(notePrayed(state.habit))),
            prayMarks: addPrayMark(state.prayMarks ?? [], prayerId),
            ...(keep ?? {}),
          };
        });
      },

      toggleStar: (prayerId) => {
        const { starredByMe, prayers, dailySaves, dailyHidden } = get();
        const has = starredByMe.includes(prayerId);
        const save = dailySaves.find((s) => s.prayerId === prayerId);
        const next = has
          ? save && !save.pinned
            ? { dailySaves: dropDaily(dailySaves, prayerId) }
            : {}
          : rememberDaily(dailySaves, dailyHidden, prayerId, false);
        set({
          starredByMe: has
            ? starredByMe.filter((id) => id !== prayerId)
            : [...starredByMe, prayerId],
          prayers: prayers.map((p) =>
            p.id === prayerId
              ? { ...p, starCount: Math.max(0, (p.starCount ?? 0) + (has ? -1 : 1)) }
              : p,
          ),
          ...next,
        });
      },

      toggleFollow: (userId) => {
        const state = get();
        const { currentUserId, follows, followRequests, notifications, users } = state;
        if (userId === currentUserId) return;
        const has = follows.some((f) => f.followerId === currentUserId && f.followeeId === userId);
        if (has) {
          set({
            follows: follows.filter((f) => !(f.followerId === currentUserId && f.followeeId === userId)),
          });
          return;
        }
        const pending = followRequests.find((r) => r.fromId === currentUserId && r.toId === userId);
        if (pending) {
          set({
            followRequests: followRequests.filter((r) => r.id !== pending.id),
            notifications: notifications.filter(
              (n) => !(n.type === "follow_request" && n.actorId === currentUserId && n.recipientId === userId),
            ),
          });
          return;
        }
        const target = users.find((u) => u.id === userId);
        if (target?.privateAccount) {
          const now = new Date().toISOString();
          const request: FollowRequest = { id: newId("fr"), fromId: currentUserId, toId: userId, createdAt: now };
          set({
            followRequests: [request, ...followRequests],
            notifications: [
              {
                id: newId("n"),
                type: "follow_request",
                actorId: currentUserId,
                recipientId: userId,
                createdAt: now,
                read: false,
              },
              ...notifications,
            ],
          });
          return;
        }
        set({
          follows: [...follows, { followerId: currentUserId, followeeId: userId }],
        });
      },
      approveFollowRequest: (fromId) => {
        const { currentUserId, follows, followRequests, notifications } = get();
        const already = follows.some((f) => f.followerId === fromId && f.followeeId === currentUserId);
        set({
          followRequests: followRequests.filter((r) => !(r.fromId === fromId && r.toId === currentUserId)),
          follows: already ? follows : [...follows, { followerId: fromId, followeeId: currentUserId }],
          notifications: notifications.filter(
            (n) => !(n.type === "follow_request" && n.actorId === fromId && (!n.recipientId || n.recipientId === currentUserId)),
          ),
        });
      },
      declineFollowRequest: (fromId) => {
        const { currentUserId, followRequests, notifications } = get();
        set({
          followRequests: followRequests.filter((r) => !(r.fromId === fromId && r.toId === currentUserId)),
          notifications: notifications.filter(
            (n) => !(n.type === "follow_request" && n.actorId === fromId && (!n.recipientId || n.recipientId === currentUserId)),
          ),
        });
      },

      toggleJoin: (communityId) => {
        if (isSealedGroup(communityId)) return;
        const { joinedCommunities, groupOrder, memberships, currentUserId } = get();
        const members = new Set(memberships?.[communityId] ?? []);
        const has = members.has(currentUserId);
        if (has) members.delete(currentUserId);
        else members.add(currentUserId);
        const order = groupOrder ?? [];
        const mirror = currentUserId === CURRENT_USER_ID;
        const nextJoined = !mirror
          ? joinedCommunities
          : has
            ? joinedCommunities.filter((id) => id !== communityId)
            : joinedCommunities.includes(communityId)
              ? joinedCommunities
              : [...joinedCommunities, communityId];
        set({
          joinedCommunities: nextJoined,
          groupOrder: !mirror || has || order.includes(communityId) ? order : [...order, communityId],
          memberships: { ...(memberships ?? {}), [communityId]: [...members] },
        });
      },

      compose: (payload) => {
        const text = payload.text?.trim();
        if (!text || text.length > 280) return null;
        const state = get();
        if (payload.replyToId) {
          const parent = state.prayers.find((p) => p.id === payload.replyToId);
          if (!parent) return null;
          const author = state.users.find((u) => u.id === parent.authorId);
          const policy = author?.commentPolicy ?? "mutual";
          const onPublic = payload.replyGroupId === "public" || parent.visibility === "public";
          if (onPublic) {
            if (parent.visibility !== "public" && !prayerIncludesPublic(parent)) return null;
            if (!canCommentOnPublicPrayer(state.currentUserId, parent.authorId, state.follows, policy)) return null;
          } else {
            const threadId = payload.replyGroupId;
            if (threadId && threadId !== "public" && !isGroupMember(threadId, state.currentUserId)) {
              return null;
            }
            if (!canCommentOnPrayer(state.currentUserId, parent, state.joinedCommunities, state.follows, policy)) {
              return null;
            }
          }
        }
        const tags = Array.from(text.matchAll(/#([A-Za-z][A-Za-z0-9_]{1,30})/g)).map((m) => m[1]);
        const parent = payload.replyToId
          ? state.prayers.find((p) => p.id === payload.replyToId)
          : undefined;
        const visibility: Visibility =
          parent?.visibility ??
          payload.visibility ??
          (payload.communityId ? "group" : "public");
        let communityId = payload.communityId ?? parent?.communityId;
        const sealedHere =
          isSealedGroup(communityId) ||
          isSealedGroup(payload.communityId) ||
          Boolean(
            parent &&
              (isSealedGroup(parent.communityId) ||
                (parent.groupIds ?? []).some((id) => isSealedGroup(id)) ||
                isWarriorContentId(parent.id)),
          );
        const sealedId = sealedHere
          ? (isSealedGroup(communityId) ? communityId : undefined) ??
            (parent && isSealedGroup(parent.communityId) ? parent.communityId : undefined) ??
            parent?.groupIds?.find((id) => isSealedGroup(id))
          : undefined;
        if (sealedId) communityId = sealedId;
        if (!payload.replyToId && (visibility === "group" || sealedHere) && communityId && visibility !== "church") {
          if (!isGroupMember(communityId, state.currentUserId)) return null;
        }
        if (!payload.replyToId && visibility === "church") {
          const allowed = churchesForUser(
            state.currentUserId,
            state.communities,
            state.groupProfiles,
            state.memberships ?? {},
          );
          if (!communityId || !allowed.some((church) => church.id === communityId)) return null;
        }
        const forcedVisibility: Visibility = sealedHere ? "group" : visibility;
        const prayer: Prayer = {
          id: newId("p"),
          authorId: state.currentUserId,
          text,
          scripture: payload.scripture,
          tags,
          createdAt: new Date().toISOString(),
          replyToId: payload.replyToId,
          replyGroupId: sealedId
            ? sealedId
            : payload.replyGroupId ?? (parent?.visibility === "public" ? "public" : undefined),
          communityId,
          visibility: forcedVisibility,
          alsoPublic:
            sealedHere || !(payload.alsoPublic && forcedVisibility !== "public" && forcedVisibility !== "private")
              ? undefined
              : true,
          prayedCount: 0,
          starCount: 0,
          liftCount: 0,
          replyCount: 0,
          urgentUntil: payload.urgent && !payload.replyToId ? new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString() : undefined,
        };
        const notes = [...state.notifications];
        if (prayer.urgentUntil) {
          const audience = state.users.filter((u) => u.id !== prayer.authorId);
          for (const person of audience) {
            if (person.id !== state.currentUserId) continue;
            if (state.mutedUrgentIds.includes(prayer.authorId)) continue;
            notes.unshift({
              id: newId("n"),
              type: "urgent",
              actorId: prayer.authorId,
              recipientId: person.id,
              prayerId: prayer.id,
              createdAt: prayer.createdAt,
              read: false,
            });
          }
        }
        set({
          prayers: [
            prayer,
            ...state.prayers.map((p) =>
              payload.replyToId && p.id === payload.replyToId
                ? { ...p, replyCount: p.replyCount + 1 }
                : p,
            ),
          ],
          notifications: notes,
          lastPostedGroupId:
            forcedVisibility === "group" && prayer.communityId ? prayer.communityId : state.lastPostedGroupId,
          composeOpen: false,
          replyToId: null,
          replyGroupId: null,
          ...(payload.replyToId
            ? {}
            : rememberDaily(state.dailySaves, state.dailyHidden, prayer.id, true)),
        });
        if (typeof window !== "undefined" && typeof window.dispatchEvent === "function" && !payload.replyToId) {
          window.dispatchEvent(new CustomEvent("prayerx-dove-celebrate"));
        }
        return prayer.id;
      },

      deletePrayer: (prayerId) => {
        const state = get();
        const target = state.prayers.find((p) => p.id === prayerId);
        if (!target || target.authorId !== state.currentUserId) return;
        const drop = new Set<string>([prayerId]);
        for (const prayer of state.prayers) {
          if (prayer.replyToId === prayerId || prayer.liftOfId === prayerId) drop.add(prayer.id);
        }
        set({
          prayers: state.prayers
            .filter((p) => !drop.has(p.id))
            .map((p) =>
              target.replyToId && p.id === target.replyToId
                ? { ...p, replyCount: Math.max(0, p.replyCount - 1) }
                : p,
            ),
          notifications: state.notifications.filter((n) => !n.prayerId || !drop.has(n.prayerId)),
          dailySaves: state.dailySaves.filter((s) => !drop.has(s.prayerId)),
          dailyHidden: state.dailyHidden.filter((id) => !drop.has(id)),
          starredByMe: state.starredByMe.filter((id) => !drop.has(id)),
          prayedByMe: state.prayedByMe.filter((id) => !drop.has(id)),
          heartedByMe: (state.heartedByMe ?? []).filter((id) => !drop.has(id)),
          commentHeartedByMe: (state.commentHeartedByMe ?? []).filter((id) => !drop.has(id)),
          boosts: (state.boosts ?? []).filter((b) => !drop.has(b.prayerId)),
          removedPrayerIds: [...new Set([...(state.removedPrayerIds ?? []), ...drop])],
          editingPrayerId: state.editingPrayerId === prayerId ? null : state.editingPrayerId,
          composeOpen: state.editingPrayerId === prayerId ? false : state.composeOpen,
          updateComposerFor: state.updateComposerFor === prayerId ? null : state.updateComposerFor,
          editHistoryFor: state.editHistoryFor === prayerId ? null : state.editHistoryFor,
        });
      },
      deletePrayerUpdate: (prayerId, updateId) => {
        const state = get();
        const target = state.prayers.find((p) => p.id === prayerId);
        if (!target || target.authorId !== state.currentUserId) return;
        const updates = target.updates ?? [];
        const removed = updates.find((item) => item.id === updateId);
        if (!removed) return;
        const nextUpdates = updates.filter((item) => item.id !== updateId);
        const answered = removed.marksAnswered ? nextUpdates.some((item) => item.marksAnswered) : target.answered;
        set({
          prayers: state.prayers.map((p) =>
            p.id === prayerId ? { ...p, updates: nextUpdates, answered } : p,
          ),
        });
      },

      markNotificationsRead: () => {
        const me = get().currentUserId;
        set({
          notifications: get().notifications.map((n) =>
            !n.recipientId || n.recipientId === me ? { ...n, read: true } : n,
          ),
        });
      },

      updateProfile: (patch) => {
        const { currentUserId, users } = get();
        set({
          users: users.map((u) => (u.id === currentUserId ? { ...u, ...patch } : u)),
        });
      },

      reportPrayer: (prayerId, _reason, _note) => {
        const { reportedPrayerIds, starredByMe, dailySaves, dailyHidden } = get();
        if (reportedPrayerIds.includes(prayerId)) return;
        set({
          reportedPrayerIds: [...reportedPrayerIds, prayerId],
          starredByMe: starredByMe.filter((id) => id !== prayerId),
          dailySaves: dropDaily(dailySaves, prayerId),
          dailyHidden: dailyHidden.includes(prayerId) ? dailyHidden : [...dailyHidden, prayerId],
        });
      },

      openCompose: (replyToId, replyGroupId, communityId) => {
        if (Date.now() < composeBlockedUntil) return;
        if (replyToId) {
          const state = get();
          const parent = state.prayers.find((p) => p.id === replyToId);
          if (!parent) return;
          const author = state.users.find((u) => u.id === parent.authorId);
          const policy = author?.commentPolicy ?? "mutual";
          const onPublic = replyGroupId === "public" || parent.visibility === "public";
          const allowed = onPublic
            ? canCommentOnPublicPrayer(state.currentUserId, parent.authorId, state.follows, policy)
            : canCommentOnPrayer(state.currentUserId, parent, state.joinedCommunities, state.follows, policy);
          if (!allowed) return;
        }
        set({
          composeOpen: true,
          replyToId: replyToId ?? null,
          replyGroupId: replyGroupId ?? null,
          composeCommunityId: replyToId ? null : communityId ?? null,
        });
      },
      closeCompose: () =>
        set({
          composeOpen: false,
          replyToId: null,
          replyGroupId: null,
          composeCommunityId: null,
          editingPrayerId: null,
        }),
      openPrayerRoom: () => set({ prayerRoomOpen: true, composeOpen: false, replyToId: null, replyGroupId: null }),
      closePrayerRoom: () => set({ prayerRoomOpen: false }),
      setAccoladesOpen: (open) => set({ accoladesOpen: open }),
      setCelebration: (tier) => set({ celebration: tier }),
      setShortcutsOpen: (open) => set({ shortcutsOpen: open }),
      markScopeSeen: (scope) => {
        const state = get();
        const seen = state.seenAt ?? { home: "2026-11-21T00:00:00.000Z", groups: {} };
        let newest = Date.now();
        const consider = (iso?: string) => {
          const t = iso ? new Date(iso).getTime() : Number.NaN;
          if (!Number.isNaN(t) && t > newest) newest = t;
        };
        if (scope === "notifications") {
          for (const note of state.notifications) {
            if (note.recipientId && note.recipientId !== state.currentUserId) continue;
            if (isHiddenId(note.actorId)) continue;
            consider(note.createdAt);
          }
          for (const request of state.followRequests) {
            if (request.toId !== state.currentUserId || isHiddenId(request.fromId)) continue;
            consider(request.createdAt);
          }
          const me = state.currentUserId;
          set({
            seenAt: { ...seen, notifications: new Date(newest).toISOString() },
            notifications: state.notifications.map((note) =>
              !note.recipientId || note.recipientId === me ? { ...note, read: true } : note,
            ),
          });
          return;
        }
        const following = new Set(
          state.follows.filter((f) => f.followerId === state.currentUserId).map((f) => f.followeeId),
        );
        for (const prayer of state.prayers) {
          if (prayer.replyToId || prayer.liftOfId || state.reportedPrayerIds.includes(prayer.id) || isHiddenId(prayer.authorId)) {
            continue;
          }
          if (scope === "home") {
            if (inMyPeople(prayer, state.currentUserId, state.joinedCommunities, following, state.boosts ?? [])) {
              consider(prayer.createdAt);
            }
            continue;
          }
          const inGroup =
            scope === "church"
              ? prayer.visibility === "church" || prayerGroupIds(prayer).includes("church")
              : prayerGroupIds(prayer).includes(scope);
          if (inGroup) consider(prayer.createdAt);
        }
        const stamp = new Date(newest).toISOString();
        if (scope === "home") set({ seenAt: { ...seen, home: stamp } });
        else set({ seenAt: { ...seen, groups: { ...seen.groups, [scope]: stamp } } });
      },
      muteUrgent: (userId) => {
        const ids = get().mutedUrgentIds ?? [];
        if (!ids.includes(userId)) set({ mutedUrgentIds: [...ids, userId] });
      },
      unmuteUrgent: (userId) => {
        set({ mutedUrgentIds: (get().mutedUrgentIds ?? []).filter((id) => id !== userId) });
      },
      toggleBoost: (prayerId) => {
        const state = get();
        const prayer = state.prayers.find((p) => p.id === prayerId);
        if (!prayer || prayer.replyToId || prayer.liftOfId) return;
        if (prayer.visibility === "private") return;
        const mine = (state.boosts ?? []).filter((b) => b.prayerId === prayerId && b.userId === state.currentUserId);
        if (mine.length > 0) {
          set({
            boosts: state.boosts.filter((b) => !(b.prayerId === prayerId && b.userId === state.currentUserId)),
            prayers: state.prayers.map((p) =>
              p.id === prayerId ? { ...p, boostCount: Math.max(0, (p.boostCount ?? mine.length) - mine.length) } : p,
            ),
          });
          return;
        }
        const note =
          prayer.authorId === state.currentUserId
            ? null
            : {
                id: newId("n"),
                type: "boost" as const,
                actorId: state.currentUserId,
                recipientId: prayer.authorId,
                prayerId,
                createdAt: new Date().toISOString(),
                read: false,
              };
        set({
          boosts: [...(state.boosts ?? []), { prayerId, userId: state.currentUserId, createdAt: new Date().toISOString() }],
          prayers: state.prayers.map((p) =>
            p.id === prayerId ? { ...p, boostCount: (p.boostCount ?? 0) + 1 } : p,
          ),
          notifications: note ? [note, ...state.notifications] : state.notifications,
        });
      },
      createGroup: (name, kind) => {
        const id = newId("c");
        const labels: Record<string, string> = {
          church: "Church",
          family: "Family",
          mens: "Men’s",
          womens: "Women’s",
          life: "Life group",
          household: "Family circle",
          other: "Group",
        };
        const me = get().currentUserId;
        const community = {
          id,
          name: name?.trim() || "New group",
          slug: id,
          description: labels[kind] ?? "Group",
          hue: 200,
          extraMembers: 1,
          kind,
        };
        set({
          communities: [...get().communities, community],
          joinedCommunities: [...get().joinedCommunities, id],
          groupOrder: [...(get().groupOrder ?? []), id],
          lastPostedGroupId: id,
          leaders: { ...(get().leaders ?? {}), [id]: me },
          memberships: { ...(get().memberships ?? {}), [id]: [me] },
        });
        return id;
      },
      saveGroupProfile: (groupId, patch) => {
        const state = get();
        const leader = state.leaders?.[groupId];
        if (leader !== state.currentUserId) return false;
        const name = patch.name?.trim();
        if (patch.name != null && !name) return false;
        const profiles = { ...(state.groupProfiles ?? {}) };
        const prev = profiles[groupId] ?? {};
        profiles[groupId] = {
          ...prev,
          ...(name ? { name } : {}),
          ...(patch.image ? { image: patch.image } : {}),
        };
        const communities =
          groupId === "church"
            ? state.communities
            : state.communities.map((c) => (c.id === groupId && name ? { ...c, name } : c));
        set({ groupProfiles: profiles, communities });
        return true;
      },
      addGroupMember: (groupId, userId) => {
        const state = get();
        if (state.leaders?.[groupId] !== state.currentUserId) return;
        if (isSealedGroup(groupId) && userId !== "u_jordan" && userId !== "u_brandon") return;
        const members = state.memberships?.[groupId] ?? [];
        if (members.includes(userId)) return;
        const memberships = { ...(state.memberships ?? {}), [groupId]: [...members, userId] };
        const joined =
          userId === state.currentUserId && !state.joinedCommunities.includes(groupId)
            ? [...state.joinedCommunities, groupId]
            : state.joinedCommunities;
        set({ memberships, joinedCommunities: joined });
      },
      removeGroupMember: (groupId, userId) => {
        const state = get();
        if (state.leaders?.[groupId] !== state.currentUserId) return;
        if (userId === state.leaders?.[groupId]) return;
        const members = (state.memberships?.[groupId] ?? []).filter((id) => id !== userId);
        const memberships = { ...(state.memberships ?? {}), [groupId]: members };
        const joined =
          userId === state.currentUserId
            ? state.joinedCommunities.filter((id) => id !== groupId)
            : state.joinedCommunities;
        set({ memberships, joinedCommunities: joined });
      },
      setGroupOrder: (ids) => set({ groupOrder: ids }),
      setDiscoverPublic: (on) => set({ discoverPublic: on }),
      hideGroup: (groupId) => {
        if (isSealedGroup(groupId)) return;
        const { currentUserId, hiddenGroupsByUser } = get();
        const mine = hiddenGroupsByUser?.[currentUserId] ?? [];
        if (mine.includes(groupId)) return;
        set({
          hiddenGroupsByUser: {
            ...(hiddenGroupsByUser ?? {}),
            [currentUserId]: [...mine, groupId],
          },
        });
      },
      unhideGroup: (groupId) => {
        const { currentUserId, hiddenGroupsByUser } = get();
        const mine = hiddenGroupsByUser?.[currentUserId] ?? [];
        set({
          hiddenGroupsByUser: {
            ...(hiddenGroupsByUser ?? {}),
            [currentUserId]: mine.filter((id) => id !== groupId),
          },
        });
      },
      createPrayerChain: ({ prayerId, groupId, date, slots }) => {
        const prayerChains = get().prayerChains ?? [];
        if (prayerChains.some((item) => item.prayerId === prayerId)) return;
        set({
          prayerChains: [...prayerChains, { id: newId("chain"), prayerId, groupId, date, slots }],
        });
      },
      claimChainSlot: (chainId, hour) => {
        const { currentUserId } = get();
        const prayerChains = get().prayerChains ?? [];
        set({
          prayerChains: prayerChains.map((chain) =>
            chain.id !== chainId
              ? chain
              : {
                  ...chain,
                  slots: chain.slots.map((slot) =>
                    slot.hour === hour && !slot.userId ? { ...slot, userId: currentUserId } : slot,
                  ),
                },
          ),
        });
      },
      leaveChainSlot: (chainId, hour) => {
        const { currentUserId } = get();
        const prayerChains = get().prayerChains ?? [];
        set({
          prayerChains: prayerChains.map((chain) =>
            chain.id !== chainId
              ? chain
              : {
                  ...chain,
                  slots: chain.slots.map((slot) =>
                    slot.hour === hour && slot.userId === currentUserId ? { ...slot, userId: null } : slot,
                  ),
                },
          ),
        });
      },
      setDailyCadence: (prayerId, cadence) => {
        const { dailySaves, dailyHidden } = get();
        set(rememberDaily(dailySaves, dailyHidden, prayerId, true, cadence));
      },
      removeFromDaily: (prayerId) => {
        const { dailySaves, dailyHidden } = get();
        set({
          dailySaves: dropDaily(dailySaves, prayerId),
          dailyHidden: dailyHidden.includes(prayerId) ? dailyHidden : [...dailyHidden, prayerId],
        });
      },
      restoreDailyRemoval: ({ prayerId, save, index, addedHidden }) => {
        const { dailySaves, dailyHidden } = get();
        let nextSaves = dailySaves;
        if (save && !dailySaves.some((s) => s.prayerId === prayerId)) {
          const at = Math.max(0, Math.min(index, dailySaves.length));
          nextSaves = [...dailySaves.slice(0, at), save, ...dailySaves.slice(at)];
        }
        set({
          dailySaves: nextSaves,
          dailyHidden: addedHidden ? dailyHidden.filter((id) => id !== prayerId) : dailyHidden,
        });
      },
      markAnswered: (prayerId) => {
        const { currentUserId, prayers, prayedByMe } = get();
        const target = prayers.find((p) => p.id === prayerId);
        if (!target || target.authorId !== currentUserId) return;
        const marking = !target.answered;
        const nextPrayers = prayers.map((p) =>
          p.id === prayerId
            ? {
                ...p,
                answered: marking,
                answeredAt: marking ? new Date().toISOString() : undefined,
                originalText: marking ? (p.originalText ?? p.text) : p.originalText,
                originalCreatedAt: marking ? (p.originalCreatedAt ?? p.createdAt) : p.originalCreatedAt,
              }
            : p,
        );
        let celebration = get().celebration;
        if (marking) {
          const before = answeredWitnessStats(prayers, currentUserId, prayedByMe).answered;
          const after = answeredWitnessStats(nextPrayers, currentUserId, prayedByMe).answered;
          const prevTier = answeredTierAt(before).index;
          const nextTier = answeredTierAt(after);
          if (nextTier.index > prevTier && nextTier.current) celebration = nextTier.current.celebrate;
        }
        set({ prayers: nextPrayers, celebration });
      },
      addPrayerUpdate: (prayerId, text, marksAnswered) => {
        const state = get();
        const trimmed = text?.trim();
        const target = state.prayers.find((p) => p.id === prayerId);
        if (!target || target.authorId !== state.currentUserId || !trimmed) return;
        const update = {
          id: newId("u"),
          text: trimmed,
          createdAt: new Date().toISOString(),
          marksAnswered: marksAnswered || undefined,
        };
        const updates = (target.updates ?? []).map((item) =>
          marksAnswered ? { ...item, marksAnswered: undefined } : item,
        );
        updates.push(update);
        const nextAnswered = updates.some((item) => item.marksAnswered)
          ? true
          : (target.updates ?? []).some((item) => item.marksAnswered)
            ? false
            : Boolean(target.answered);
        const answeredAt = nextAnswered
          ? marksAnswered
            ? (target.answeredAt ?? update.createdAt)
            : target.answeredAt
          : undefined;
        const prayers = state.prayers.map((p) =>
          p.id === prayerId ? { ...p, updates, answered: nextAnswered, answeredAt } : p,
        );
        const prayer = prayers.find((p) => p.id === prayerId)!;
        let notifications = notifyPrayedPeople(state, prayer, "update");
        if (marksAnswered) notifications = notifyPrayedPeople({ ...state, notifications }, prayer, "answered");
        set({ prayers, notifications });
      },
      setUpdateAnswered: (prayerId, updateId, answered) => {
        const state = get();
        const target = state.prayers.find((p) => p.id === prayerId);
        if (!target || target.authorId !== state.currentUserId) return;
        const updates = (target.updates ?? []).map((item) => ({
          ...item,
          marksAnswered: item.id === updateId ? answered || undefined : answered ? undefined : item.marksAnswered,
        }));
        const nextAnswered = updates.some((item) => item.marksAnswered);
        const prayers = state.prayers.map((p) =>
          p.id === prayerId
            ? {
                ...p,
                updates,
                answered: nextAnswered,
                answeredAt: nextAnswered ? (target.answeredAt ?? new Date().toISOString()) : undefined,
              }
            : p,
        );
        const prayer = prayers.find((p) => p.id === prayerId)!;
        const notifications = answered ? notifyPrayedPeople(state, prayer, "answered") : state.notifications;
        set({ prayers, notifications });
      },
      editPrayer: (prayerId, patch) => {
        const state = get();
        const target = state.prayers.find((p) => p.id === prayerId);
        const text = patch.text?.trim();
        if (!target || target.authorId !== state.currentUserId || !text) return;
        const now = new Date().toISOString();
        const prior = target.editHistory?.length
          ? target.editHistory
          : [{ text: target.text, at: target.originalCreatedAt ?? target.createdAt }];
        const editHistory = prior[prior.length - 1]?.text === text ? prior : [...prior, { text, at: now }];
        let urgentUntil = target.urgentUntil;
        if (patch.urgent) {
          if (!urgentUntil || new Date(urgentUntil).getTime() <= Date.now()) {
            urgentUntil = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
          }
        } else {
          urgentUntil = undefined;
        }
        const groupKept =
          patch.visibility === "group" &&
          patch.communityId &&
          (target.communityId === patch.communityId || target.groupIds?.includes(patch.communityId));
        const sealed =
          isWarriorContentId(target.id) ||
          isSealedGroup(target.communityId) ||
          (target.groupIds ?? []).some((id) => isSealedGroup(id));
        const churchOk =
          patch.visibility === "church" &&
          Boolean(patch.communityId) &&
          churchesForUser(state.currentUserId, state.communities, state.groupProfiles, state.memberships ?? {}).some(
            (church) => church.id === patch.communityId,
          );
        const prayers = state.prayers.map((p) =>
          p.id !== prayerId
            ? p
            : sealed
              ? {
                  ...p,
                  text,
                  visibility: "group" as const,
                  communityId: target.communityId,
                  groupIds: target.groupIds?.length ? target.groupIds : target.communityId ? [target.communityId] : p.groupIds,
                  alsoPublic: undefined,
                  urgentUntil,
                  editHistory,
                  editedAt: now,
                }
            : {
                ...p,
                text,
                visibility: patch.visibility === "church" && !churchOk ? target.visibility : patch.visibility,
                communityId:
                  patch.visibility === "group"
                    ? patch.communityId
                    : patch.visibility === "church"
                      ? churchOk
                        ? patch.communityId
                        : target.communityId
                      : undefined,
                groupIds:
                  patch.visibility === "group"
                    ? groupKept && p.groupIds?.length
                      ? p.groupIds
                      : patch.communityId
                        ? [patch.communityId]
                        : p.groupIds
                    : undefined,
                alsoPublic:
                  (patch.visibility === "group" || (patch.visibility === "church" && churchOk)) && patch.alsoPublic
                    ? true
                    : undefined,
                urgentUntil,
                editHistory,
                editedAt: now,
              },
        );
        set({ prayers, composeOpen: false, editingPrayerId: null, replyToId: null, replyGroupId: null, composeCommunityId: null });
      },
      openEditPrayer: (prayerId) => {
        const state = get();
        const target = state.prayers.find((p) => p.id === prayerId);
        if (!target || target.authorId !== state.currentUserId) return;
        set({
          composeOpen: true,
          editingPrayerId: prayerId,
          replyToId: null,
          replyGroupId: null,
          composeCommunityId: null,
          updateComposerFor: null,
        });
      },
      openUpdateComposer: (prayerId) => set({ updateComposerFor: prayerId }),
      closeUpdateComposer: () => set({ updateComposerFor: null }),
      setShareImage: (request) => set({ shareImage: request }),
      openEditHistory: (prayerId) => set({ editHistoryFor: prayerId }),
      resetDemo: () =>
        set({
          ...createSeed(),
          composeOpen: false,
          replyToId: null,
          replyGroupId: null,
          shortcutsOpen: false,
          prayerRoomOpen: false,
          editingPrayerId: null,
          updateComposerFor: null,
          shareImage: null,
          editHistoryFor: null,
          habit: defaultHabit(),
          prayMarks: [],
          heartedByMe: [],
          commentHeartedByMe: [],
          hiddenGroupsByUser: {},
        }),
      syncDove: () => {
        const next = personalDoveNote(reconcileHabit(get().habit));
        const prev = get().habit;
        if (
          next.streak !== prev.streak ||
          next.pending !== prev.pending ||
          next.prayedToday !== prev.prayedToday ||
          next.brokenFrom !== prev.brokenFrom ||
          next.streakResetOpen !== prev.streakResetOpen ||
          next.graceReset !== prev.graceReset ||
          next.graceUsed !== prev.graceUsed ||
          next.graceAllowance !== prev.graceAllowance ||
          next.graceMonth !== prev.graceMonth ||
          next.lifetimeDays !== prev.lifetimeDays ||
          next.personalNote !== prev.personalNote ||
          next.personalNoteOn !== prev.personalNoteOn
        ) {
          set({ habit: next });
        }
      },
      dismissDove: () => set({ habit: dismissPrompt(get().habit) }),
      dismissGoalNote: () => set({ habit: { ...get().habit, goalNote: null } }),
      dismissPersonalNote: () => {
        const habit = get().habit;
        const today = dateKey();
        const note = habit.personalNote ?? (habit.pending === "welcome" ? "welcome" : null);
        set({
          habit: {
            ...habit,
            personalNote: null,
            pending: habit.pending === "welcome" || habit.pending === "morning" ? null : habit.pending,
            dismissedMorning: note === "morning" ? today : habit.dismissedMorning,
            dismissedWelcome: note === "welcome" ? today : habit.dismissedWelcome,
            partwayNoteOn: note === "partway" ? today : habit.partwayNoteOn,
          },
        });
      },
      dismissStreakReset: () => set({ habit: { ...get().habit, streakResetOpen: false } }),
      setDailyGoal: (goal) => set({ habit: { ...get().habit, dailyGoal: goal } }),
      setDoveReminder: (enabled, time) => {
        const habit = get().habit;
        set({
          habit: {
            ...habit,
            reminderEnabled: enabled,
            reminderTime: time ?? habit.reminderTime,
          },
        });
      },
      fireDoveReminder: () => {
        const habit = reconcileHabit(get().habit);
        if (!habit.reminderEnabled) {
          if (habit.pending !== get().habit.pending || habit.streak !== get().habit.streak) {
            set({ habit });
          }
          return;
        }
        const now = new Date();
        const today = dateKey(now);
        const prayed = habit.lastPrayedDate === today;
        if (habit.reminderFiredOn === today || prayed) {
          if (habit.pending !== get().habit.pending) set({ habit });
          return;
        }
        const [hh, mm] = habit.reminderTime.split(":").map(Number);
        if (Number.isNaN(hh) || Number.isNaN(mm)) return;
        const due = new Date(now);
        due.setHours(hh, mm, 0, 0);
        if (now.getTime() < due.getTime()) return;
        const next: HabitState = {
          ...habit,
          reminderFiredOn: today,
          pending:
            habit.pending === "celebrate" || habit.pending === "milestone" ? habit.pending : "reminder",
        };
        set({ habit: next });
        if (typeof Notification !== "undefined" && Notification.permission === "granted") {
          try {
            new Notification("Pray with Friends", {
              body: "A quiet moment to pray is waiting.",
            });
          } catch {
            /* in-app dove still shows */
          }
        }
      },
      setEveningNudge: (enabled, time) => {
        const habit = get().habit;
        set({
          habit: {
            ...habit,
            nudgeEnabled: enabled,
            nudgeTime: time ?? habit.nudgeTime ?? "20:00",
          },
        });
      },
      previewDoveNudge: () => set({ habit: { ...get().habit, pending: "nudge" } }),
      setSoundOn: (on) => {
        setPraySound(on);
        set({ soundOn: on });
      },
      fireEveningNudge: () => {
        const raw = get().habit;
        const habit = reconcileHabit({
          ...raw,
          nudgeEnabled: raw.nudgeEnabled ?? true,
          nudgeTime: raw.nudgeTime || "20:00",
          nudgeFiredOn: raw.nudgeFiredOn ?? null,
        });
        if (habit.nudgeEnabled === false) {
          if (habit.pending === "nudge") set({ habit: { ...habit, pending: null } });
          return;
        }
        if (habit.pending === "nudge") return;
        const now = new Date();
        const today = dateKey(now);
        const prayed = habit.lastPrayedDate === today;
        if (prayed || habit.nudgeFiredOn === today) return;
        if (!nudgeDue(now, habit.nudgeTime || "20:00")) return;
        const blocked =
          habit.pending === "celebrate" ||
          habit.pending === "milestone" ||
          habit.pending === "grace" ||
          habit.pending === "reminder";
        if (blocked) return;
        const platform = window.Capacitor?.getPlatform?.();
        const native = platform === "ios" || platform === "android";
        if (!native && typeof Notification !== "undefined" && Notification.permission === "granted") {
          try {
            const note = new Notification("Pray with Friends", {
              body: EVENING_NUDGE_BODY,
              icon: "/dove-mascot.png",
            });
            note.onclick = () => {
              window.focus();
              get().openPrayerRoom();
              note.close();
            };
          } catch {
            set({ habit: { ...habit, pending: "nudge", nudgeFiredOn: today } });
            return;
          }
          set({ habit: { ...habit, nudgeFiredOn: today } });
          return;
        }
        if (native) {
          set({ habit: { ...habit, nudgeFiredOn: today } });
          return;
        }
        set({ habit: { ...habit, pending: "nudge", nudgeFiredOn: today } });
      },
    }),
    {
      name: "upperroom-v4",
      storage: createGatedStorage(),
      skipHydration: true,
      version: SEED_VERSION,
      migrate: (persisted) => {
        const incoming = (persisted ?? {}) as Partial<SeedState> & {
          habit?: HabitState;
          prayMarks?: PrayMark[];
          dailySaves?: DailySave[];
          dailyHidden?: string[];
          boosts?: SeedState["boosts"];
          mutedUrgentIds?: string[];
        };
        const removedUserIds = new Set<string>(REMOVED_ACCOUNT_IDS);
        for (const user of incoming.users ?? []) {
          if (isRemovedAccount(user)) removedUserIds.add(user?.id);
        }
        const stripUser = (id?: string | null) => !!id && removedUserIds.has(id);
        const dropUserKeys = <T,>(rec?: Record<string, T>) => {
          if (!rec) return rec;
          const next: Record<string, T> = {};
          for (const [key, value] of Object.entries(rec)) {
            if (!stripUser(key)) next[key] = value;
          }
          return next;
        };
        const state = {
          ...incoming,
          currentUserId: stripUser(incoming.currentUserId) ? CURRENT_USER_ID : incoming.currentUserId,
          users: (incoming.users ?? []).filter((u) => !isRemovedAccount(u)),
          prayers: (incoming.prayers ?? []).map((p) => ({
            ...p,
            text: scrubRemovedName(p.text),
            originalText: p.originalText ? scrubRemovedName(p.originalText) : p.originalText,
            prayedBy: dropUserKeys(p.prayedBy),
            prayedAt: dropUserKeys(p.prayedAt),
            prayedLog: dropUserKeys(p.prayedLog),
            updates: p.updates?.map((item) => ({ ...item, text: scrubRemovedName(item.text) })),
            editHistory: p.editHistory?.map((item) => ({ ...item, text: scrubRemovedName(item.text) })),
          })),
          follows: (incoming.follows ?? []).filter(
            (f) => !stripUser(f.followerId) && !stripUser(f.followeeId) && !dropBrandonLink(f.followerId) && !dropBrandonLink(f.followeeId),
          ),
          notifications: (incoming.notifications ?? [])
            .filter(
              (n) =>
                !stripUser(n.actorId) &&
                !stripUser(n.recipientId) &&
                !dropBrandonLink(n.actorId) &&
                !dropBrandonLink(n.recipientId) &&
                n.id !== "n_brandon_request" &&
                !isWarriorContentId(n.prayerId) &&
                !isSealedGroup(n.groupId),
            )
            .map((n) => (n.body ? { ...n, body: scrubRemovedName(n.body) } : n)),
          followRequests: (incoming.followRequests ?? []).filter(
            (r) =>
              !stripUser(r.fromId) &&
              !stripUser(r.toId) &&
              !dropBrandonLink(r.fromId) &&
              !dropBrandonLink(r.toId) &&
              r.id !== "fr_brandon_jordan",
          ),
          boosts: (incoming.boosts ?? []).filter((b) => !stripUser(b.userId) && !isWarriorContentId(b.prayerId)),
          mutedUrgentIds: (incoming.mutedUrgentIds ?? []).filter((id) => !stripUser(id)),
          lists: incoming.lists?.map((list) => ({
            ...list,
            name: scrubRemovedName(list.name),
            description: scrubRemovedName(list.description),
            memberIds: list.memberIds.filter((id) => !stripUser(id) && !dropBrandonLink(id)),
          })),
        };
        const seed = createSeed();
        const seedCounts = new Map(seed.users.map((u) => [u.id, u?.prayersPrayed]));
        const starred = state.starredByMe ?? [];
        const prayed = state.prayedByMe ?? [];
        const prayers = state.prayers ?? [];
        const me = state.currentUserId ?? "";
        const users = (state.users ?? []).filter((u) => !isRemovedAccount(u));
        const knownUsers = new Set(users.map((u) => u.id));
        const usersWithNew = [...users, ...seed.users.filter((u) => !knownUsers.has(u.id))];
        const have = new Set(prayers.map((p) => p.id));
        const removed = new Set<string>(
          ((state as { removedPrayerIds?: string[] }).removedPrayerIds ?? []).filter(
            (id): id is string => typeof id === "string" && !isWarriorContentId(id),
          ),
        );
        const pool = [...seed.prayers, ...prayers];
        for (const prayer of pool) {
          if (isWarriorContentId(prayer.id)) continue;
          if (stripUser(prayer.authorId)) removed.add(prayer.id);
          if (prayer.replyToId && isWarriorContentId(prayer.replyToId)) removed.add(prayer.id);
          if (prayer.liftOfId && isWarriorContentId(prayer.liftOfId)) removed.add(prayer.id);
        }
        if (removed.size) {
          let grew = true;
          while (grew) {
            grew = false;
            for (const prayer of pool) {
              if (removed.has(prayer.id)) continue;
              if (
                (prayer.replyToId && removed.has(prayer.replyToId)) ||
                (prayer.liftOfId && removed.has(prayer.liftOfId))
              ) {
                removed.add(prayer.id);
                grew = true;
              }
            }
          }
        }
        const kept = (id: string) => !removed.has(id);
        const seedComments = seed.prayers.filter((p) => /_c\d+$/.test(p.id) && !have.has(p.id) && kept(p.id));
        const seedThreads = seed.prayers.filter((p) => p.id.startsWith("p_thread_") && !have.has(p.id) && kept(p.id));
        const feedPrayers = seed.prayers.filter(
          (p) => p.id.startsWith("p_feed_") && !p.replyToId && !have.has(p.id) && kept(p.id),
        );
        const todayGroup = seed.prayers.filter(
          (p) => p.id.startsWith("p_today19_") && !have.has(p.id) && kept(p.id),
        );
        const extraSeed = seed.prayers.filter(
          (p) =>
            (p.id === "p_reply_mens" ||
              p.id === "p_multigroup" ||
              p.id === "p_reply_mg_mens" ||
              p.id === "p_reply_mg_life" ||
              p.id === "p_unseen_family" ||
              p.id === "p_unseen_life" ||
              p.id === "p_unseen_mens" ||
              p.id === "p_urgent_hannah" ||
              p.id === "p_jordan_public" ||
              p.id === "p_grace_public" ||
              p.id === "p_mom_surgery" ||
              p.id === "p_anniversary" ||
              p.id === "p_family_week" ||
              p.id === "p_family_answered" ||
              p.id === "p_house_1" ||
              p.id === "p_house_2") &&
            !have.has(p.id) &&
            kept(p.id),
        );
        const answeredIds = new Set(seed.prayers.filter((p) => p.answered).map((p) => p.id));
        const seedPrayerById = new Map(seed.prayers.map((p) => [p.id, p]));
        const mergedPrayers = [...todayGroup, ...extraSeed, ...feedPrayers, ...seedComments, ...seedThreads, ...prayers].map((p) => {
          const seeded = seedPrayerById.get(p.id);
          const withAnswered = answeredIds.has(p.id) && p.answered == null ? { ...p, answered: true } : p;
          const withOriginal =
            seeded?.originalText && !withAnswered.originalText
              ? {
                  ...withAnswered,
                  originalText: seeded.originalText,
                  originalCreatedAt: seeded.originalCreatedAt,
                }
              : withAnswered;
          const userAnswered = Boolean(p.updates?.some((item) => item.marksAnswered));
          const userUnanswered = Boolean(p.updates?.length) && !userAnswered && p.answered === false;
          const withTestimony = seeded
            ? {
                ...withOriginal,
                text: p.editedAt ? p.text : seeded.text,
                tags: seeded.tags,
                replyCount: Math.max(withOriginal.replyCount ?? 0, seeded.replyCount ?? 0),
                updates: p.updates ?? withOriginal.updates,
                editHistory: p.editHistory ?? withOriginal.editHistory,
                editedAt: p.editedAt ?? withOriginal.editedAt,
                ...(seeded.answered && !userUnanswered
                  ? {
                      answered: true as const,
                      originalText: seeded.originalText,
                      originalCreatedAt: seeded.originalCreatedAt,
                      heartCount: withOriginal.heartCount ?? seeded.heartCount,
                    }
                  : userAnswered
                    ? { answered: true as const }
                    : userUnanswered
                      ? { answered: false as const }
                      : {}),
              }
            : withOriginal;
          if (withTestimony.id === "p20") return { ...withTestimony, alsoPublic: true, replyCount: Math.max(withTestimony.replyCount, 1) };
          if (seeded?.id === "p_feed_01") {
            const updates = [...(withTestimony.updates ?? [])];
            for (const item of seeded.updates ?? []) {
              if (!updates.some((u) => u.id === item.id)) updates.push(item);
            }
            return { ...withTestimony, updates };
          }
          if (seeded?.urgentUntil && (withTestimony.id === "p_urgent_hannah" || withTestimony.id === "p7" || withTestimony.id === "p_feed_07")) {
            return {
              ...withTestimony,
              urgentUntil: seeded.urgentUntil,
              createdAt:
                withTestimony.id === "p_urgent_hannah" || withTestimony.id === "p_feed_07"
                  ? seeded.createdAt
                  : withTestimony.createdAt,
            };
          }
          if (
            seeded?.replyToId &&
            withTestimony.heartCount == null &&
            typeof seeded.heartCount === "number"
          ) {
            return { ...withTestimony, heartCount: seeded.heartCount };
          }
          return withTestimony;
        }).filter((p) => kept(p.id) && !stripUser(p.authorId) && !isWarriorContentId(p.id));
        const warriorId = resolveWarriorGroupId(
          ((state as { communities?: { id: string; name?: string }[] }).communities ?? []),
        );
        const prayersOut = [
          ...mergedPrayers,
          ...seed.prayers.filter((p) => isWarriorContentId(p.id)).map((p) => retargetWarriorPrayer(p, warriorId)),
        ];
        const outside = (id: string) => kept(id) && !isWarriorContentId(id);
        const follows = (state.follows ?? []).filter(
          (f) => !dropBrandonLink(f.followerId) && !dropBrandonLink(f.followeeId),
        );
        const storedCommunities = (state as { communities?: SeedState["communities"] }).communities ?? [];
        const haveCommunity = new Set(storedCommunities.map((c) => c.id));
        const seedGroup = seed.communities.find((c) => c.id === PRAYER_WARRIORS_ID);
        const warriorRow = {
          id: warriorId,
          name: "Prayer Warriors",
          slug: warriorId === PRAYER_WARRIORS_ID ? (seedGroup?.slug ?? "prayer-warriors") : "prayer-warriors-private",
          description: seedGroup?.description ?? "Private. Only the two members can see these prayers.",
          hue: seedGroup?.hue ?? 84,
          extraMembers: 0,
          kind: seedGroup?.kind ?? ("other" as const),
        };
        const baseCommunities =
          storedCommunities.length === 0
            ? seed.communities.filter((c) => !isSealedGroup(c.id) || c.id === warriorId)
            : [
                ...storedCommunities.filter((c) => !isSealedGroup(c.id) || c.id === warriorId),
                ...seed.communities.filter((c) => !haveCommunity.has(c.id) && !isSealedGroup(c.id)),
              ];
        if (!baseCommunities.some((c) => c.id === warriorId)) baseCommunities.push(warriorRow);
        const communities = baseCommunities.map((c) => ({
          ...c,
          name: c.id === warriorId ? "Prayer Warriors" : scrubRemovedName(c.name),
          description: c.id === warriorId ? warriorRow.description : scrubRemovedName(c.description),
        }));
        const storedChains = (state as { prayerChains?: SeedState["prayerChains"] }).prayerChains ?? [];
        const haveChain = new Set(storedChains.map((c) => c.id));
        const prayerChains = [
          ...storedChains,
          ...seed.prayerChains.filter((c) => !haveChain.has(c.id) && kept(c.prayerId)),
        ]
          .filter((c) => outside(c.prayerId))
          .map((c) => ({
            ...c,
            slots: c.slots.map((slot) =>
              slot.userId && stripUser(slot.userId) ? { ...slot, userId: null } : slot,
            ),
          }));
        const haveNotes = new Set((state.notifications ?? []).map((n) => n.id));
        const extraNotes = seed.notifications.filter(
          (n) =>
            !haveNotes.has(n.id) &&
            !(n.prayerId && (removed.has(n.prayerId) || isWarriorContentId(n.prayerId))) &&
            !isSealedGroup(n.groupId) &&
            n.id !== "n_brandon_request" &&
            !dropBrandonLink(n.actorId) &&
            !dropBrandonLink(n.recipientId) &&
            !stripUser(n.actorId) &&
            !stripUser(n.recipientId),
        );
        const seedById = new Map(seed.users.map((u) => [u.id, u]));
        return {
          ...state,
          users: usersWithNew.filter((u) => !isRemovedAccount(u)).map((u) => {
            const seeded = seedById.get(u.id);
            if (u.id === "u_brandon" && seeded) {
              return { ...seeded, hidden: false, showFullNameOnPublic: true, showPhotoOnPublic: true };
            }
            const hannah = u.id === "u_hannah";
            const photoUrl =
              u.id === "u_jordan"
                ? u?.photoUrl?.trim()
                  ? u?.photoUrl
                  : "/avatars/byrontalley.jpg"
                : seeded?.showPhotoOnPublic && seeded.photoUrl
                  ? seeded?.photoUrl
                  : u?.photoUrl;
            return {
              ...u,
              name: scrubRemovedName(u.id === "u_jordan" ? "Byron Talley" : hannah ? "Hannah Park" : u.name),
              handle: u.id === "u_jordan" ? "byrontalley" : u.handle,
              bio: scrubRemovedName(u.id === "u_jordan" && seeded?.bio ? seeded.bio : u.bio),
              location: scrubRemovedName(u.id === "u_jordan" && seeded?.location ? seeded.location : u.location),
              showFullNameOnPublic: hannah ? true : u.showFullNameOnPublic,
              showPhotoOnPublic: u.id === "u_jordan" || Boolean(seeded?.showPhotoOnPublic) ? true : u.showPhotoOnPublic,
              photoUrl: photoUrl?.includes("brandon-biggs") ? undefined : photoUrl,
              hidden: u.hidden,
              prayersPrayed:
                typeof u?.prayersPrayed === "number" ? u?.prayersPrayed : (seedCounts.get(u.id) ?? 0),
              currentStreak: u.id === "u_jordan" ? 0 : (u.currentStreak ?? seeded?.currentStreak),
              bestStreak: u.bestStreak ?? seeded?.bestStreak,
              yearRibbons: u.yearRibbons ?? seeded?.yearRibbons,
              privateAccount:
                typeof u.privateAccount === "boolean" ? u.privateAccount : Boolean(seeded?.privateAccount),
            };
          }),
          prayers: prayersOut,
          communities,
          follows,
          notifications: [...extraNotes, ...(state.notifications ?? [])]
            .filter(
              (n) =>
                (!n.prayerId || (!removed.has(n.prayerId) && !isWarriorContentId(n.prayerId))) &&
                !isSealedGroup(n.groupId) &&
                n.id !== "n_brandon_request" &&
                !dropBrandonLink(n.actorId) &&
                !dropBrandonLink(n.recipientId) &&
                !stripUser(n.actorId) &&
                !stripUser(n.recipientId),
            )
            .map((n) => (n.body ? { ...n, body: scrubRemovedName(n.body) } : n)),
          followRequests: [
            ...seed.followRequests.filter((r) => {
              const stored = (state as { followRequests?: FollowRequest[] }).followRequests ?? [];
              if (stored.some((have) => have.id === r.id)) return false;
              return !follows.some((f) => f.followerId === r.fromId && f.followeeId === r.toId);
            }),
            ...((state as { followRequests?: FollowRequest[] }).followRequests ?? []),
          ].filter(
            (r) =>
              !stripUser(r.fromId) &&
              !stripUser(r.toId) &&
              !dropBrandonLink(r.fromId) &&
              !dropBrandonLink(r.toId) &&
              r.id !== "fr_brandon_jordan",
          ),
          joinedCommunities: (() => {
            const viewer = state.currentUserId ?? CURRENT_USER_ID;
            const base = Array.isArray(state.joinedCommunities) ? state.joinedCommunities : [...seed.joinedCommunities];
            const without = base.filter((id) => !isSealedGroup(id));
            if (viewer !== CURRENT_USER_ID) return without;
            return without.includes(warriorId) ? without : [...without, warriorId];
          })(),
          prayMarks: state.prayMarks ?? [],
          dailySaves: (state.dailySaves ?? seedDailySaves(starred, prayed, prayers, me)).filter((s) => outside(s.prayerId)),
          dailyHidden: (state.dailyHidden ?? []).filter((id) => outside(id)),
          prayedByMe: [...new Set([...(state.prayedByMe ?? []), "p8", "p13", "p20", "p23"])].filter((id) => outside(id)),
          starredByMe: (state.starredByMe ?? []).filter((id) => outside(id)),
          heartedByMe: ((state as { heartedByMe?: string[] }).heartedByMe ?? []).filter((id) => outside(id)),
          commentHeartedByMe: ((state as { commentHeartedByMe?: string[] }).commentHeartedByMe ?? []).filter((id) =>
            outside(id),
          ),
          habit: seedHabit(state.habit),
          boosts: (() => {
            const stored = (state as { boosts?: SeedState["boosts"] }).boosts;
            const base = stored?.length ? stored : seed.boosts;
            const haveBoost = new Set(base.map((b) => `${b.prayerId}:${b.userId}`));
            const added = seed.boosts.filter(
              (b) => b.prayerId.startsWith("p_feed_") && !haveBoost.has(`${b.prayerId}:${b.userId}`),
            );
            return [...base, ...added].filter((b) => outside(b.prayerId) && !stripUser(b.userId) && !dropBrandonLink(b.userId));
          })(),
          mutedUrgentIds: ((state as { mutedUrgentIds?: string[] }).mutedUrgentIds ?? []).filter((id) => !stripUser(id)),
          seenAt: (state as { seenAt?: SeedState["seenAt"] }).seenAt ?? seed.seenAt,
          lastPostedGroupId: (state as { lastPostedGroupId?: string | null }).lastPostedGroupId ?? seed.lastPostedGroupId,
          groupOrder: (() => {
            const viewer = state.currentUserId ?? CURRENT_USER_ID;
            const base = (state as { groupOrder?: string[] }).groupOrder ?? [...seed.joinedCommunities];
            const without = base.filter((id) => !isSealedGroup(id));
            if (viewer !== CURRENT_USER_ID) return without;
            return without.includes(warriorId) ? without : [...without, warriorId];
          })(),
          discoverPublic: Boolean((state as { discoverPublic?: boolean }).discoverPublic),
          hiddenGroupsByUser: Object.fromEntries(
            Object.entries(
              (state as { hiddenGroupsByUser?: Record<string, string[]> }).hiddenGroupsByUser ?? {},
            )
              .filter(([userId]) => !stripUser(userId))
              .map(([userId, ids]) => [userId, (ids ?? []).filter((id) => !isSealedGroup(id))]),
          ),
          prayerChains,
          livePraying: Object.fromEntries(
            Object.entries((state as { livePraying?: SeedState["livePraying"] }).livePraying ?? {})
              .filter(([prayerId]) => outside(prayerId))
              .map(([prayerId, people]) => [
                prayerId,
                Object.fromEntries(Object.entries(people ?? {}).filter(([userId]) => !stripUser(userId))),
              ]),
          ),
          lastDigestWeek: (state as { lastDigestWeek?: string | null }).lastDigestWeek ?? null,
          memberships: (() => {
            const saved = (state as { memberships?: Record<string, string[]> }).memberships;
            const seeded = defaultGroupMemberships();
            const clean = (ids: string[]) => ids.filter((id) => !stripUser(id) && id !== "u_brandon");
            const seal = (next: Record<string, string[]>) => {
              for (const id of Object.keys(next)) next[id] = clean(next[id] ?? []);
              next[warriorId] = ["u_jordan", "u_brandon"];
              return next;
            };
            if (!saved) {
              const next = { ...seeded };
              const viewer = state.currentUserId ?? CURRENT_USER_ID;
              for (const id of state.joinedCommunities ?? []) {
                if (isSealedGroup(id)) continue;
                const set = new Set(next[id] ?? []);
                if (!stripUser(viewer)) set.add(viewer);
                next[id] = [...set];
              }
              return seal(next);
            }
            const next = { ...seeded };
            for (const [id, members] of Object.entries(saved)) next[id] = members;
            return seal(next);
          })(),
          leaders: {
            ...Object.fromEntries(
              Object.entries({
                ...defaultGroupLeaders([
                  ...seed.communities.map((c) => c.id),
                  ...((state.communities ?? []).map((c) => c.id)),
                  warriorId,
                ]),
                ...((state as { leaders?: Record<string, string> }).leaders ?? {}),
              }).map(([id, userId]) => [id, stripUser(userId) ? CURRENT_USER_ID : userId]),
            ),
            [warriorId]: CURRENT_USER_ID,
          },
          groupProfiles: Object.fromEntries(
            Object.entries((state as { groupProfiles?: SeedState["groupProfiles"] }).groupProfiles ?? {}).map(
              ([id, profile]) => [
                id,
                profile?.image?.includes("brandon-biggs")
                  ? { ...profile, image: undefined, name: profile?.name ? scrubRemovedName(profile?.name) : profile?.name }
                  : profile?.name
                    ? { ...profile, name: scrubRemovedName(profile?.name) }
                    : profile,
              ],
            ),
          ),
          removedPrayerIds: [...removed],
        };
      },
      partialize: (s) => ({
        users: s.users,
        prayers: s.prayers,
        removedPrayerIds: s.removedPrayerIds,
        communities: s.communities,
        follows: s.follows,
        prayedByMe: s.prayedByMe,
        starredByMe: s.starredByMe,
        joinedCommunities: s.joinedCommunities,
        notifications: s.notifications,
        followRequests: s.followRequests,
        lists: s.lists,
        currentUserId: s.currentUserId,
        reportedPrayerIds: s.reportedPrayerIds,
        habit: s.habit,
        prayMarks: s.prayMarks,
        heartedByMe: s.heartedByMe,
        commentHeartedByMe: s.commentHeartedByMe,
        dailySaves: s.dailySaves,
        dailyHidden: s.dailyHidden,
        soundOn: s.soundOn,
        boosts: s.boosts,
        mutedUrgentIds: s.mutedUrgentIds,
        seenAt: s.seenAt,
        lastPostedGroupId: s.lastPostedGroupId,
        groupOrder: s.groupOrder,
        discoverPublic: s.discoverPublic,
        hiddenGroupsByUser: s.hiddenGroupsByUser,
        prayerChains: s.prayerChains,
        livePraying: s.livePraying,
        lastDigestWeek: s.lastDigestWeek,
        memberships: s.memberships,
        leaders: s.leaders,
        groupProfiles: s.groupProfiles,
      }),
    },
  ),
);

setMembershipReader(() => usePrayerStore.getState().memberships ?? defaultGroupMemberships());

let composeBlockedUntil = 0;

/** Ignore compose opens briefly so a tap that closes the prayer room cannot fall through onto a comment button. */
export function blockComposeOpens(ms = 800) {
  composeBlockedUntil = Date.now() + ms;
}

let publicHomeRequested = false;

export function requestPublicHome() {
  publicHomeRequested = true;
  if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent("prayerx-public-home"));
}

export function takePublicHome() {
  const pending = publicHomeRequested;
  publicHomeRequested = false;
  return pending;
}

export function hydratePrayerStore() {
  void usePrayerStore.persist.rehydrate();
}

/** Mark a scope seen after persisted state is loaded, including if hydration wins the race. */
export function markScopeWhenReady(scope: string) {
  const mark = () => usePrayerStore.getState().markScopeSeen(scope);
  const unsub = usePrayerStore.persist.onFinishHydration(mark);
  if (usePrayerStore.persist.hasHydrated()) mark();
  return unsub;
}

export function useCurrentUser(): User | null {
  return usePrayerStore((s) => {
    if (!s.currentUserId) return null;
    return s.users.find((u) => u.id === s.currentUserId) ?? null;
  });
}

export function followerCount(userId: string, follows: SeedState["follows"], extra: number) {
  return extra + follows.filter((f) => f.followeeId === userId).length;
}

export function followingCount(userId: string, follows: SeedState["follows"], extra: number) {
  return extra + follows.filter((f) => f.followerId === userId).length;
}

export function notificationBadgeCount(
  notifications: { read: boolean; recipientId?: string; type: string; actorId?: string; createdAt?: string }[],
  requests: { toId: string; fromId?: string; createdAt?: string }[],
  userId: string,
  seenAt?: string,
) {
  const after = seenAt ? new Date(seenAt).getTime() : 0;
  const newer = (iso?: string) => !seenAt || (iso != null && new Date(iso).getTime() > after);
  const unread = notifications.filter(
    (n) =>
      (!n.recipientId || n.recipientId === userId) &&
      n.type !== "follow_request" &&
      !isHiddenId(n.actorId) &&
      !n.read &&
      newer(n.createdAt),
  ).length;
  const pending = requests.filter(
    (r) => r.toId === userId && !isHiddenId(r.fromId) && newer(r.createdAt),
  ).length;
  return unread + pending;
}
