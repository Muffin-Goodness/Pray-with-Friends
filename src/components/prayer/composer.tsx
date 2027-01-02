import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { BookOpen, ChevronDown, ChevronLeft, Church, Globe, Lock, Users, X } from "lucide-react";
import { toast } from "sonner";
import { UserAvatar } from "@/components/user/avatar";
import { useCurrentUser, usePrayerStore } from "@/lib/store";
import { churchNameForPrayer, viewerChurches } from "@/lib/churches";
import { isGroupMember, viewerCanListGroup } from "@/lib/group-access";
import { isSealedGroup } from "@/lib/prayer-warriors";
import { orderedJoined } from "@/lib/group-order";
import type { Community, Prayer, Scripture, Visibility } from "@/lib/types";
import { cn } from "@/lib/utils";

const MAX = 280;

export function Composer({
  autoFocus = false,
  replyToId,
  replyGroupId,
  communityId,
  onPosted,
  onCancel,
  editing = null,
  placeholder,
  bordered = true,
  sheet = false,
  keyboardOpen = false,
  collapsible = false,
  hideAvatar = false,
}: {
  autoFocus?: boolean;
  replyToId?: string | null;
  replyGroupId?: string;
  communityId?: string;
  onPosted?: (id: string) => void;
  onCancel?: () => void;
  editing?: Prayer | null;
  placeholder?: string;
  bordered?: boolean;
  sheet?: boolean;
  /** Mobile sheet: the software keyboard is covering the layout viewport. */
  keyboardOpen?: boolean;
  /** Home: one-line bar until tapped. */
  collapsible?: boolean;
  hideAvatar?: boolean;
}) {
  const me = useCurrentUser();
  const compose = usePrayerStore((s) => s.compose);
  const editPrayer = usePrayerStore((s) => s.editPrayer);
  const communities = usePrayerStore((s) => s.communities);
  const memberships = usePrayerStore((s) => s.memberships);
  const groupProfiles = usePrayerStore((s) => s.groupProfiles);
  const groupOrder = usePrayerStore((s) => s.groupOrder);
  const lastPostedGroupId = usePrayerStore((s) => s.lastPostedGroupId);
  const [text, setText] = useState(editing?.text ?? "");
  const [showScripture, setShowScripture] = useState(false);
  const [ref, setRef] = useState("");
  const [verse, setVerse] = useState("");
  const [urgent, setUrgent] = useState(
    Boolean(editing?.urgentUntil && new Date(editing.urgentUntil).getTime() > Date.now()),
  );
  const editGroup = editing?.visibility === "group" ? editing.communityId ?? editing.groupIds?.[0] : undefined;
  const memberOf = (id?: string) => Boolean(id && isGroupMember(id, me?.id ?? ""));
  const churches = viewerChurches(me?.id ?? "",  communities, groupProfiles);
  const editChurch =
    editing?.visibility === "church"
      ? churches.find((church) => church.id === editing.communityId || (editing.communityId === "ch_outpost" && church.id === "church"))
          ?.id ??
        churches.find((church) => church.id === "church" && (!editing.communityId || editing.communityId === "church"))?.id ??
        churches[0]?.id
      : undefined;
  const [churchId, setChurchId] = useState<string | undefined>(editChurch ?? churches[0]?.id);
  const defaultGroup =
    (memberOf(editGroup) ? editGroup : undefined) ??
    (memberOf(communityId) ? communityId : undefined) ??
    (memberOf(lastPostedGroupId ?? undefined) ? lastPostedGroupId ?? undefined : undefined);
  const [visibility, setVisibility] = useState<Visibility>(editing?.visibility ?? (defaultGroup ? "group" : "public"));
  const [groupId, setGroupId] = useState<string | undefined>(defaultGroup);
  const [sharePublic, setSharePublic] = useState(Boolean(editing?.alsoPublic));
  const [audienceOpen, setAudienceOpen] = useState(false);
  const [pickingGroups, setPickingGroups] = useState(false);
  const audienceRef = useRef<HTMLDivElement>(null);
  const textRef = useRef<HTMLTextAreaElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const touchedAudience = useRef(Boolean(editing));
  const [expanded, setExpanded] = useState(!collapsible);

  const limit = editing ? Math.max(2000, editing.text.length) : MAX;
  const remaining = limit - text.length;
  const needsGroup = visibility === "group" && !groupId && !communityId;
  const disabled = text?.trim().length === 0 || remaining < 0 || needsGroup;
  const viewerGroupIds = communities
    .filter((c) => c.id !== "church" && isGroupMember(c.id, me?.id ?? "") && viewerCanListGroup(c.id, me?.id ?? ""))
    .map((c) => c.id);
  const groupList = orderedJoined(communities, viewerGroupIds, groupOrder);
  const selectedGroup = communities.find((c) => c.id === groupId);
  const canAddPublic =
    !isSealedGroup(selectedGroup?.id) &&
    !isSealedGroup(communityId) &&
    (visibility === "church" || (visibility === "group" && Boolean(selectedGroup)));
  const includesPublic = visibility === "public" || (canAddPublic && sharePublic);
  const selectedChurch = churches.find((church) => church.id === churchId);
  const audienceName =
    visibility === "church"
      ? (selectedChurch?.name ??
        (editing ? churchNameForPrayer(editing, communities, groupProfiles) : "Church"))
      : visibility === "private"
        ? "My Prayers"
        : visibility === "group"
          ? (selectedGroup?.name ?? "Groups")
          : "Public";
  const postingNote = includesPublic
    ? visibility === "public"
      ? "Posting to Public. Public viewers see your first name only."
      : `Posting to ${audienceName} and the public. Public viewers see your first name only.`
    : `Posting to ${audienceName} only.`;

  useEffect(() => {
    if (replyToId || editing) return;
    if (communityId) {
      if (!isGroupMember(communityId, me?.id ?? "")) return;
      setVisibility("group");
      setGroupId(communityId);
      setSharePublic(false);
      touchedAudience.current = false;
      return;
    }
    if (touchedAudience.current) return;
    if (lastPostedGroupId && isGroupMember(lastPostedGroupId, me?.id ?? "")) {
      setVisibility("group");
      setGroupId(lastPostedGroupId);
    }
  }, [communityId, replyToId, lastPostedGroupId, editing, me?.id, memberships]);

  useEffect(() => {
    if (editing) return;
    if (visibility === "church" && !churches.some((church) => church.id === churchId)) {
      setVisibility(groupId && memberOf(groupId) ? "group" : "public");
    }
    if (visibility === "group" && groupId && !memberOf(groupId)) {
      setGroupId(undefined);
      setVisibility("public");
    }
  }, [visibility, groupId, churches, churchId, memberships, me?.id, editing]);

  useEffect(() => {
    if (!collapsible || !expanded) return;
    textRef.current?.focus();
  }, [collapsible, expanded]);

  useLayoutEffect(() => {
    const el = textRef.current;
    if (!el || !sheet) return;
    const slot = el.parentElement;
    if (!slot) return;
    const mobile = window.matchMedia("(max-width: 767px)").matches;
    const fit = () => {
      el.style.height = "auto";
      if (!mobile) {
        el.style.height = `${Math.max(el.scrollHeight, 160)}px`;
        return;
      }
      const styles = getComputedStyle(slot);
      const pad = parseFloat(styles.paddingTop) + parseFloat(styles.paddingBottom);
      let used = pad;
      for (const node of slot.children) {
        if (node === el) continue;
        const child = node as HTMLElement;
        const childStyles = getComputedStyle(child);
        used += child.offsetHeight + parseFloat(childStyles.marginTop) + parseFloat(childStyles.marginBottom);
      }
      const available = Math.max(48, slot.clientHeight - used);
      const next = Math.min(el.scrollHeight, available);
      el.style.height = `${next}px`;
    };
    fit();
    if (!mobile) return;
    const observer = new ResizeObserver(fit);
    observer.observe(slot);
    return () => observer.disconnect();
  }, [text, sheet, showScripture, keyboardOpen, urgent]);

  useEffect(() => {
    if (!collapsible || !expanded) return;
    function onPointerDown(event: PointerEvent) {
      const root = rootRef.current;
      if (!root || root.contains(event.target as Node)) return;
      if (text?.trim().length > 0) return;
      setPickingGroups(false);
      setAudienceOpen(false);
      setExpanded(false);
    }
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [collapsible, expanded, text]);

  function submit() {
    if (visibility === "group" && !memberOf(groupId ?? communityId)) return;
    if (visibility === "church" && !churches.some((church) => church.id === churchId)) return;
    const churchTarget = visibility === "church" ? churchId : undefined;
    if (editing) {
      editPrayer(editing.id, {
        text,
        visibility,
        communityId: visibility === "group" ? groupId : churchTarget,
        alsoPublic: canAddPublic && sharePublic,
        urgent,
      });
      onPosted?.(editing.id);
      return;
    }
    const scripture: Scripture | undefined =
      showScripture && ref?.trim() && verse?.trim()
        ? { ref: ref?.trim(), text: verse?.trim() }
        : undefined;
    const id = compose({
      text,
      scripture,
      replyToId: replyToId ?? undefined,
      replyGroupId,
      communityId: visibility === "group" ? groupId ?? communityId : churchTarget,
      visibility,
      alsoPublic: canAddPublic && sharePublic,
      urgent: urgent && !replyToId,
    });
    if (!id) return;
    setText("");
    setRef("");
    setVerse("");
    setShowScripture(false);
    setUrgent(false);
    toast(replyToId ? "Prayed with them" : "Prayer posted");
    onPosted?.(id);
    if (collapsible) setExpanded(false);
  }

  function pickAudience(next: Visibility, nextGroup?: string) {
    touchedAudience.current = true;
    setVisibility(next);
    if (next === "church") setChurchId(nextGroup ?? churchId ?? churches[0]?.id);
    else setGroupId(nextGroup);
    setSharePublic(false);
    setAudienceOpen(false);
    if (next === "group" && !nextGroup) setPickingGroups(true);
    else setPickingGroups(false);
  }

  if (collapsible && !expanded) {
    return (
      <button
        type="button"
        onClick={() => setExpanded(true)}
        className={cn(
          "flex w-full items-center gap-3 px-4 py-2 text-left",
          bordered && "border-b border-border",
        )}
      >
        {hideAvatar ? null : <UserAvatar user={me} size={32} className="composer-avatar" />}
        <span className="min-w-0 self-center truncate text-[15px] leading-snug text-muted">{placeholder ?? "What’s on your heart?"}</span>
      </button>
    );
  }

  if (pickingGroups) {
    return (
      <div ref={rootRef}>
      <GroupsPicker
        communities={groupList}
        selectedId={groupId}
        onBack={() => setPickingGroups(false)}
        onPick={(id) => {
          touchedAudience.current = true;
          setVisibility("group");
          setGroupId(id);
          setSharePublic(false);
          setPickingGroups(false);
          setAudienceOpen(false);
        }}
      />
      </div>
    );
  }

  return (
    <div
      ref={rootRef}
      className={cn(
        sheet
          ? "flex min-h-0 flex-1 flex-col"
          : cn("flex gap-3 px-4 py-3", bordered && "border-b border-border"),
      )}
    >
      {sheet || hideAvatar ? null : <UserAvatar user={me} size={40} />}
      <div
        className={cn(
          "min-w-0 flex-1",
          sheet && "flex min-h-0 flex-1 flex-col",
        )}
      >
        <div
          className={cn(
            sheet && "flex min-h-0 flex-1 flex-col overflow-hidden px-4 pt-2 pb-1",
          )}
        >
          {sheet ? (
            <div className="mb-3 flex shrink-0 items-center gap-3">
              {hideAvatar ? null : <UserAvatar user={me} size={40} />}
              <p className="min-w-0 truncate text-sm font-semibold">{me?.name}</p>
            </div>
          ) : null}
          <textarea
            ref={textRef}
            value={text}
            autoFocus={autoFocus}
            data-tutorial="compose-text"
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if ((e.metaKey || e.ctrlKey) && e.key === "Enter" && !disabled) submit();
            }}
            placeholder={placeholder ?? "What’s on your heart?"}
            rows={sheet ? 1 : 3}
            className={cn(
              "box-border w-full min-w-0 max-w-full resize-none overflow-y-auto bg-transparent leading-snug text-fg placeholder:text-muted focus:outline-none",
              sheet ? "min-h-12 text-2xl md:min-h-[10rem]" : "text-xl",
            )}
          />
          {text.length > 0 ? <CharCount used={text.length} max={limit} /> : null}
          {showScripture ? (
            <div className="mt-3 rounded-xl border border-border bg-surface-2 p-3">
              <div className="mb-2 flex items-center justify-between">
                <p className="text-xs font-semibold text-muted">Scripture</p>
                <button
                  type="button"
                  aria-label="Remove scripture"
                  onClick={() => {
                    setShowScripture(false);
                    setRef("");
                    setVerse("");
                  }}
                  className="rounded-full p-1 text-muted hover:bg-hover hover:text-fg"
                >
                  <X className="size-4" />
                </button>
              </div>
              <input
                value={ref}
                onChange={(e) => setRef(e.target.value)}
                placeholder="Psalm 23:1"
                className="mb-2 w-full rounded-md bg-surface-2 px-3 py-2 text-sm text-fg placeholder:text-muted focus:outline-none focus:ring-1 focus:ring-accent"
              />
              <textarea
                value={verse}
                onChange={(e) => setVerse(e.target.value)}
                placeholder="The verse itself, if you’d like to include it."
                rows={2}
                className="w-full resize-none rounded-md bg-surface-2 px-3 py-2 font-serif text-sm italic text-fg placeholder:font-sans placeholder:not-italic placeholder:text-muted focus:outline-none focus:ring-1 focus:ring-accent"
              />
            </div>
          ) : null}
        </div>
        <div
          className={cn(
            sheet
              ? cn(
                  "shrink-0 border-t border-border px-4 pt-3",
                  keyboardOpen ? "pb-14" : "pb-[max(0.75rem,env(safe-area-inset-bottom))]",
                )
              : "mt-3",
          )}
        >
          <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 flex-wrap items-center gap-1">
            <button
              type="button"
              onClick={() => setShowScripture((v) => !v)}
              className={cn(
                "flex size-11 items-center justify-center rounded-full text-accent transition-colors duration-150 hover:bg-accent/10 md:size-9",
                showScripture && "bg-accent/10",
              )}
              aria-label="Add scripture"
              title="Add scripture"
            >
              <BookOpen className="size-4.5" />
            </button>
            {replyToId ? null : (
              <span data-tutorial="compose-tools" className="inline-flex flex-wrap items-center gap-1">
                <button
                  type="button"
                  aria-pressed={urgent}
                  title="Urgent (badge shows for 24 hours)"
                  onClick={() => setUrgent((on) => !on)}
                  className={cn(
                    "h-8 shrink-0 rounded-full border px-2.5 text-xs font-bold",
                    urgent
                      ? "border-[#D9A92A] bg-[#B42318] text-[#F6CC46]"
                      : "border-border text-muted hover:bg-hover",
                  )}
                >
                  Urgent
                </button>
                {communityId ? null : (
                  <>
                    <AudiencePicker
                      open={audienceOpen}
                      setOpen={setAudienceOpen}
                      visibility={visibility}
                      groupId={groupId}
                      communities={groupList}
                      churches={churches}
                      churchId={churchId}
                      showGroups={groupList.length > 0}
                      onPick={pickAudience}
                      onOpenGroups={() => {
                        setAudienceOpen(false);
                        setPickingGroups(true);
                      }}
                      menuRef={audienceRef}
                    />
                    {canAddPublic ? (
                      <button
                        type="button"
                        aria-pressed={sharePublic}
                        onClick={() => setSharePublic((on) => !on)}
                        className={cn(
                          "h-11 shrink-0 rounded-full border px-2.5 text-sm font-semibold md:h-8",
                          sharePublic
                            ? "border-accent bg-primary text-primary-fg"
                            : "border-border text-muted hover:bg-hover",
                        )}
                      >
                        + Public
                      </button>
                    ) : null}
                    {visibility === "group" && selectedGroup ? (
                      <button
                        type="button"
                        onClick={() => setPickingGroups(true)}
                        className="h-11 shrink-0 rounded-full px-2 text-sm font-semibold text-accent hover:bg-accent/10 md:h-8"
                        aria-label="Change group"
                      >
                        Change group
                      </button>
                    ) : null}
                  </>
                )}
              </span>
            )}
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {editing ? (
              <button
                type="button"
                onClick={onCancel}
                className="h-11 rounded-full border border-[#D9A92A] px-4 text-sm font-semibold text-[#3A2A05] md:h-9"
              >
                Cancel
              </button>
            ) : null}
            <button
              type="button"
              disabled={disabled}
              onClick={submit}
              className="h-11 rounded-full bg-primary px-5 text-sm font-bold text-primary-fg transition-colors duration-150 hover:bg-primary-hover disabled:opacity-50 active:scale-[0.96] md:h-9 md:px-4"
            >
              {editing ? "Save" : "Pray"}
            </button>
          </div>
          </div>
          {urgent && !replyToId ? (
            <p className="mt-1.5 text-xs font-semibold text-[#B42318]">Urgent — the badge shows for 24 hours.</p>
          ) : null}
          {sheet && !replyToId ? <p className="mt-1.5 text-xs text-[#4FA3D9]">{postingNote}</p> : null}
          {!sheet && includesPublic && !replyToId ? (
            <p className="mt-1.5 text-xs text-muted">Your first name only for the public.</p>
          ) : null}
        </div>
      </div>
    </div>
  );
}

function GroupsPicker({
  communities,
  selectedId,
  onBack,
  onPick,
}: {
  communities: Community[];
  selectedId?: string;
  onBack: () => void;
  onPick: (id: string) => void;
}) {
  return (
    <div className="flex min-h-0 flex-1 flex-col" role="dialog" aria-label="Choose a group">
      <div className="flex shrink-0 items-center gap-1 border-b border-border px-2 py-2">
        <button
          type="button"
          onClick={onBack}
          className="flex h-11 items-center gap-1 rounded-full px-3 text-sm font-bold hover:bg-hover"
          aria-label="Back"
        >
          <ChevronLeft className="size-5" />
          Back
        </button>
        <h2 className="pr-3 text-sm font-bold">Choose a group</h2>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        {communities.map((c) => {
          const active = c.id === selectedId;
          return (
            <button
              key={c.id}
              type="button"
              onClick={() => onPick(c.id)}
              className={cn(
                "flex min-h-14 w-full items-start gap-3 px-4 py-3 text-left hover:bg-hover",
                active && "bg-accent/10",
              )}
            >
              <Users className={cn("mt-0.5 size-5 shrink-0", active ? "text-accent" : "text-muted")} />
              <span className="min-w-0">
                <span className={cn("block font-bold", active ? "text-accent" : "text-fg")}>{c.name}</span>
                <span className="mt-0.5 block text-sm leading-snug text-muted">{c.description}</span>
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function AudiencePicker({
  open,
  setOpen,
  visibility,
  groupId,
  communities,
  churches,
  churchId,
  showGroups,
  onPick,
  onOpenGroups,
  menuRef,
}: {
  open: boolean;
  setOpen: (open: boolean) => void;
  visibility: Visibility;
  groupId?: string;
  communities: Community[];
  churches: { id: string; name: string }[];
  churchId?: string;
  showGroups: boolean;
  onPick: (visibility: Visibility, groupId?: string) => void;
  onOpenGroups: () => void;
  menuRef: React.RefObject<HTMLDivElement | null>;
}) {
  useEffect(() => {
    if (!open) return;
    function onDoc(e: MouseEvent) {
      if (!menuRef.current?.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, [open, menuRef, setOpen]);

  const group = communities.find((c) => c.id === groupId);
  const church = churches.find((item) => item.id === churchId) ?? churches?.[0];
  const label =
    visibility === "church"
      ? (church?.name ?? "Church")
      : visibility === "private"
        ? "My Prayers"
        : visibility === "group"
          ? (group?.name ?? "Groups")
          : "Public";
  const Icon =
    visibility === "church" ? Church : visibility === "private" ? Lock : visibility === "group" ? Users : Globe;

  return (
    <div ref={menuRef} className="relative min-w-0">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className="flex h-11 max-w-[9.5rem] items-center gap-1 rounded-full px-2 text-left text-sm font-semibold text-accent hover:bg-accent/10 sm:max-w-[12rem] md:h-8"
        aria-haspopup="menu"
        aria-expanded={open}
      >
        <Icon className="size-4 shrink-0" />
        <span className="min-w-0 break-words leading-tight">{label}</span>
        <ChevronDown className={cn("size-3.5 shrink-0", open && "rotate-180")} />
      </button>
      {open ? (
        <div
          role="menu"
          className="absolute bottom-12 left-0 z-40 max-h-[min(24rem,60dvh)] w-[min(18rem,calc(100vw-2rem))] overflow-y-auto rounded-xl bg-surface py-1 text-fg shadow-[0_0_0_1px_var(--color-border)] shadow-float md:bottom-10"
        >
          <p className="px-4 pt-2 pb-1 text-[11px] font-bold tracking-wide text-muted">SHARE WITH</p>
          {churches.map((item) => (
            <button
              key={item.id}
              type="button"
              role="menuitem"
              onClick={() => onPick("church", item.id)}
              className={cn(
                "flex w-full items-start gap-3 px-3 py-2.5 text-left",
                visibility === "church" && churchId === item.id
                  ? "bg-[#F6CC46] text-[#3A2A05]"
                  : "text-fg hover:bg-hover",
              )}
            >
              <Church className="mt-0.5 size-4 shrink-0" />
              <span className="min-w-0 flex-1">
                <span className="block font-bold break-words leading-snug">{item.name}</span>
                <span className={cn("block text-xs", visibility === "church" && churchId === item.id ? "text-[#3A2A05]/80" : "text-muted")}>
                  Your church
                </span>
              </span>
              {visibility === "church" && churchId === item.id ? <span aria-hidden>✓</span> : null}
            </button>
          ))}
          <AudienceItem
            icon={Globe}
            label="Public"
            active={visibility === "public"}
            onClick={() => onPick("public")}
          />
          {showGroups ? (
            <AudienceItem
              icon={Users}
              label="Groups"
              active={visibility === "group"}
              onClick={onOpenGroups}
            />
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

function AudienceItem({
  icon: Icon,
  label,
  active,
  onClick,
}: {
  icon: typeof Globe;
  label: string;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      role="menuitem"
      onClick={onClick}
      className={cn(
        "flex w-full items-center gap-3 px-4 py-3 text-left text-sm font-semibold hover:bg-hover md:py-2.5",
        active ? "text-accent" : "text-fg",
      )}
    >
      <Icon className="size-4" />
      {label}
    </button>
  );
}

function CharCount({ used, max }: { used: number; max: number }) {
  const remaining = max - used;
  const over = remaining < 0;
  const close = remaining <= 20 && remaining >= 0;
  const n = Math.abs(remaining);
  const unit = n === 1 ? "character" : "characters";
  const label = over ? `${n} ${unit} over` : `${n} ${unit} remaining`;
  return (
    <p
      className={cn(
        "mt-1 text-right text-xs tabular-nums",
        over ? "text-danger" : close ? "text-[#D9A92A]" : "text-muted",
      )}
      aria-live="polite"
    >
      {label}
    </p>
  );
}
