import { useEffect, useState } from "react";
import { isHiddenId } from "@/lib/hidden";
import { isGroupMember } from "@/lib/group-access";
import { isSealedGroup, isWarriorContentId } from "@/lib/prayer-warriors";
import { answeredStamp, isSunday, previewFlag, sameMonthDay, summarizeWeek, weekKey } from "@/lib/group-week";
import { groupMembers } from "@/lib/social";
import { usePrayerStore } from "@/lib/store";
import type { Notification } from "@/lib/types";

/** Creates anniversary thanks and the Sunday group digest. Renders nothing. */
export function CommunityMoments() {
  useEffect(() => {
    const run = () => ensureCommunityMoments();
    const unsub = usePrayerStore.persist.onFinishHydration(run);
    if (usePrayerStore.persist.hasHydrated()) run();
    return unsub;
  }, []);
  return null;
}

export function ensureCommunityMoments(now = new Date()) {
  const state = usePrayerStore.getState();
  const notes = [...state.notifications];
  const have = new Set(notes.map((n) => n.id));
  let changed = false;
  const previewAnniversary = previewFlag("previewAnniversary");
  const previewDigest = previewFlag("previewDigest");
  const yearAgo = new Date(now);
  yearAgo.setFullYear(now.getFullYear() - 1);

  for (const prayer of state.prayers) {
    if (prayer.authorId && isHiddenId(prayer.authorId)) continue;
    if (isWarriorContentId(prayer.id)) continue;
    const stamp = answeredStamp(prayer);
    if (!stamp) continue;
    const onDay = sameMonthDay(stamp, yearAgo);
    const previewThis = previewAnniversary && prayer.id === "p_anniversary";
    if (!onDay && !previewThis) continue;
    const prayed = new Set([prayer.authorId, ...Object.keys(prayer.prayedBy ?? {})]);
    if (previewThis) prayed.add(state.currentUserId);
    if (!prayed.has(state.currentUserId)) continue;
    const id = onDay ? `n_anniv_${prayer.id}_${now.getFullYear()}` : `n_anniv_preview_${prayer.id}`;
    if (have.has(id)) continue;
    const note: Notification = {
      id,
      type: "anniversary",
      actorId: prayer.authorId,
      recipientId: state.currentUserId,
      prayerId: prayer.id,
      createdAt: now.toISOString(),
      read: false,
      body: "A year ago this prayer was answered. Give thanks again.",
    };
    notes.unshift(note);
    have.add(id);
    changed = true;
  }

  const week = weekKey(now);
  const sendDigest = isSunday(now) || previewDigest;
  let lastDigestWeek = state.lastDigestWeek;
  if (sendDigest && (previewDigest || lastDigestWeek !== week)) {
    const groupIds = Object.keys(state.memberships ?? {}).filter(
      (groupId) => groupId !== "church" && isGroupMember(groupId, state.currentUserId),
    );
    for (const groupId of groupIds) {
      if (isSealedGroup(groupId)) continue;
      const id = `n_digest_${groupId}_${week}`;
      if (have.has(id)) continue;
      const group = state.communities.find((c) => c.id === groupId);
      const members = groupMembers(groupId, state.users, state.memberships?.[groupId] ?? []);
      const actor = members.find((u) => u.id !== state.currentUserId)?.id ?? state.currentUserId;
      if (isHiddenId(actor)) continue;
      const summary = summarizeWeek(state.prayers, groupId, group?.name ?? "Your group", now);
      const note: Notification = {
        id,
        type: "digest",
        actorId: actor,
        recipientId: state.currentUserId,
        groupId,
        createdAt: now.toISOString(),
        read: false,
        body: summary.line,
      };
      notes.unshift(note);
      have.add(id);
      changed = true;
    }
    if (!previewDigest) lastDigestWeek = week;
  }

  if (changed || lastDigestWeek !== state.lastDigestWeek) {
    usePrayerStore.setState({ notifications: notes, lastDigestWeek });
  }
}

export function GroupWeekCard({ groupId }: { groupId: string }) {
  const prayers = usePrayerStore((s) => s.prayers);
  const community = usePrayerStore((s) => s.communities.find((c) => c.id === groupId));
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  if (!ready || !community) return null;
  if (!isSunday() && !previewFlag("previewDigest")) return null;
  const summary = summarizeWeek(prayers, groupId, community.name);
  return (
    <section className="mx-4 my-3 rounded-2xl border border-[#D9A92A] bg-[#FAFAF8] px-3 py-3">
      <p className="text-sm font-extrabold text-[#3a2a08]">This week's digest</p>
      <p className="mt-1 text-sm leading-relaxed text-[#1C1915]">{summary.line}</p>
    </section>
  );
}
