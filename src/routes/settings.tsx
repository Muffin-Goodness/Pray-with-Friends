import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type ReactNode } from "react";
import { useMarkViewerReady } from "@/lib/reveal-viewer";
import { Moon, Sun } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { EditProfileDialog } from "@/components/user/edit-profile";
import { effectiveDailyGoal, DAILY_GOAL_CHOICES } from "@/lib/daily-goal";
import { personLabel } from "@/lib/privacy";
import { isHiddenUser } from "@/lib/hidden";
import { DailyReminderCard } from "@/components/settings/daily-reminder-card";
import { replayTutorial } from "@/lib/tutorial";
import { useCurrentUser, usePrayerStore } from "@/lib/store";
import { applyTheme, readTheme, type ThemeName } from "@/lib/theme";
import { applyTextSize, readTextSize, type TextSize } from "@/lib/text-size";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/settings")({ component: SettingsPage });

function SettingsPage() {
  useMarkViewerReady();
  const me = useCurrentUser();
  const reset = usePrayerStore((s) => s.resetDemo);
  const update = usePrayerStore((s) => s.updateProfile);
  const habit = usePrayerStore((s) => s.habit);
  const setDailyGoal = usePrayerStore((s) => s.setDailyGoal);
  const setEveningNudge = usePrayerStore((s) => s.setEveningNudge);
  const previewDoveNudge = usePrayerStore((s) => s.previewDoveNudge);
  const [editOpen, setEditOpen] = useState(false);
  const navigate = useNavigate();

  return (
    <>
      <PageHeader title="Settings" back="/" />
      <section className="border-b border-border px-4 py-5">
        <h2 className="text-sm font-bold text-muted">Account</h2>
        <p className="mt-2 text-[15px] font-bold">{me?.name}</p>
        <p className="mt-2 text-sm leading-relaxed text-muted">
          You’re signed in as a demo account. Prayer, follow, and compose actions stay in
          this browser.
        </p>
        <PrivacyRow
          label="Private account"
          checked={Boolean(me.privateAccount)}
          onChange={(next) => update({ privateAccount: next })}
        />
        <p className="mt-1 text-sm text-muted">
          Off by default, so your account is public and people can follow you right away. When this
          is on, the button says Request until you approve.
        </p>
        {!me.privateAccount ? (
          <div className="mt-4">
            <p className="text-sm font-semibold">Who can comment on your public prayers</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {(
                [
                  ["mutual", "Mutual follows only"],
                  ["everyone", "Everyone"],
                ] as const
              ).map(([id, label]) => {
                const on = (me.commentPolicy ?? "mutual") === id;
                return (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={on}
                    onClick={() => update({ commentPolicy: id })}
                    className={
                      on
                        ? "h-9 rounded-full bg-primary px-4 text-sm font-bold text-primary-fg"
                        : "h-9 rounded-full border border-border px-4 text-sm font-semibold hover:bg-hover"
                    }
                  >
                    {label}
                  </button>
                );
              })}
            </div>
            <p className="mt-2 text-sm text-muted">
              Anyone who can see a prayer can read its comments. Mutual follows only is the default.
              You can always comment on your own prayers.
            </p>
          </div>
        ) : null}
        <button
          type="button"
          onClick={() => setEditOpen(true)}
          className="profile-outline mt-4 h-10 rounded-full px-5 text-sm font-bold"
        >
          Edit profile
        </button>
      </section>
      <section className="border-b border-border px-4 py-5">
        <h2 className="text-sm font-bold text-muted">Public prayer privacy</h2>
        <PrivacyRow
          label="Allow my profile picture on public prayers"
          checked={Boolean(me.showPhotoOnPublic)}
          onChange={(next) => update({ showPhotoOnPublic: next })}
        />
        <PrivacyRow
          label="Show my first and last name on public prayers"
          checked={Boolean(me.showFullNameOnPublic)}
          onChange={(next) => update({ showFullNameOnPublic: next })}
        />
        <p className="mt-2 text-sm text-muted">
          Off by default. Church and group prayers can still use your photo and full name.
        </p>
      </section>
      <section className="border-b border-border px-4 py-5">
        <h2 className="text-sm font-bold text-muted">Daily prayer</h2>
        <p className="mt-2 text-sm text-muted">
          A day counts when you tap I prayed at least once. The dove keeps a quiet streak — never to
          shame you.
        </p>
        <p className="mt-4 text-sm font-semibold">Daily goal</p>
        <div className="mt-2 flex flex-wrap gap-2">
          {DAILY_GOAL_CHOICES.map((goal) => {
            const on = effectiveDailyGoal(habit.dailyGoal) === goal;
            return (
              <button
                key={goal}
                type="button"
                aria-pressed={on}
                onClick={() => setDailyGoal(goal)}
                className={
                  on
                    ? "h-9 rounded-full bg-primary px-4 text-sm font-bold text-primary-fg"
                    : "h-9 rounded-full border border-border px-4 text-sm font-semibold hover:bg-hover"
                }
              >
                {`${goal} a day`}
              </button>
            );
          })}
        </div>
        <div className="mt-5 border-t border-border pt-4">
          <PrivacyRow
            label="Evening dove nudge"
            checked={habit.nudgeEnabled !== false}
            onChange={(next) => {
              if (next && typeof Notification !== "undefined" && Notification.permission === "default") {
                void Notification.requestPermission();
              }
              setEveningNudge(next);
            }}
          />
          <label className="mt-2 flex items-center justify-between gap-3 text-sm">
            <span className="font-semibold">Nudge time</span>
            <input
              type="time"
              value={habit.nudgeTime || "20:00"}
              onChange={(e) => setEveningNudge(habit.nudgeEnabled !== false, e.target.value)}
              className="h-10 rounded-lg border border-border bg-surface px-3"
            />
          </label>
          <p className="mt-2 text-sm text-muted">
            If you haven’t prayed yet, the dove nudges you in the evening. Default is 8:00 PM.
          </p>
          <button
            type="button"
            onClick={() => previewDoveNudge()}
            className="mt-2 text-sm font-semibold text-primary hover:underline"
          >
            Preview dove nudge
          </button>
        </div>
      </section>
      <DailyReminderCard />
      <section className="border-b border-border px-4 py-5">
        <h2 className="text-sm font-bold text-muted">Muted urgent alerts</h2>
        <MutedUrgent />
      </section>
      <section className="border-b border-border px-4 py-5">
        <h2 className="text-sm font-bold text-muted">Display</h2>
        <DisplaySettings />
      </section>
      <section className="border-b border-border px-4 py-5">
        <h2 className="text-sm font-bold text-muted">Tutorial</h2>
        <button
          type="button"
          onClick={() => {
            replayTutorial();
            void navigate({ to: "/" });
          }}
          className="profile-outline mt-3 h-10 rounded-full px-5 text-sm font-bold"
        >
          Replay tutorial
        </button>
      </section>
      <section className="px-4 py-5">
        <h2 className="text-sm font-bold text-muted">Demo data</h2>
        <p className="mt-2 text-sm text-muted">
          Restore the original seeded prayers, follows, and daily list.
        </p>
        <button
          type="button"
          onClick={() => {
            reset();
          }}
          className="mt-4 h-9 rounded-full border border-danger/40 px-4 text-sm font-bold text-danger hover:bg-danger/10"
        >
          Reset demo
        </button>
      </section>
      {editOpen ? <EditProfileDialog user={me} onClose={() => setEditOpen(false)} /> : null}
    </>
  );
}

function DisplaySettings() {
  const [theme, setTheme] = useState<ThemeName>("light");
  const [size, setSize] = useState<TextSize>("default");
  useEffect(() => {
    setTheme(readTheme());
    setSize(readTextSize());
    const sync = () => {
      setTheme(readTheme());
      setSize(readTextSize());
    };
    window.addEventListener("prayerx-theme", sync);
    window.addEventListener("prayerx-text-size", sync);
    return () => {
      window.removeEventListener("prayerx-theme", sync);
      window.removeEventListener("prayerx-text-size", sync);
    };
  }, []);

  const sizes: { id: TextSize; label: string }[] = [
    { id: "default", label: "Default" },
    { id: "large", label: "Large" },
    { id: "xl", label: "Extra large" },
  ];

  return (
    <div>
      <p className="mt-2 text-sm text-muted">Pray with Friends uses sky blue and warm gold.</p>
      <p className="mt-4 text-sm font-semibold">Light or dark</p>
      <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label="Light or dark">
        <Choice
          on={theme === "light"}
          label="Light"
          icon={<Sun className="size-4" strokeWidth={2.2} />}
          onClick={() => {
            applyTheme("light");
            setTheme("light");
          }}
        />
        <Choice
          on={theme === "dark"}
          label="Dark"
          icon={<Moon className="size-4" strokeWidth={2.2} />}
          onClick={() => {
            applyTheme("dark");
            setTheme("dark");
          }}
        />
      </div>
      <p className="mt-2 text-sm text-muted">Choose Light or Dark for the app.</p>
      <p className="mt-4 text-sm font-semibold">Text size</p>
      <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label="Text size">
        {sizes.map((item) => (
          <Choice
            key={item.id}
            on={size === item.id}
            label={item.label}
            onClick={() => {
              applyTextSize(item.id);
              setSize(item.id);
            }}
          />
        ))}
      </div>
      <p className="mt-2 text-sm text-muted">
        {size === "default"
          ? "At Default, prayer card buttons stay on one line, even on small phones."
          : size === "large"
            ? "Larger text makes prayer cards easier to read. Buttons move onto a second line when they need the room."
            : "Extra large text wraps prayer card buttons onto another line when they need the room."}
      </p>
      <div className="prayer-card mt-4 overflow-hidden rounded-2xl border border-[#D9A92A] bg-surface">
        <p className="px-3 pt-3 text-xs font-bold text-[#B8860B]">Preview</p>
        <div className="px-3 py-3">
          <p className="font-bold">
            Eli <span className="font-medium text-muted">Sep 15, 2026</span> <span className="font-medium text-accent">Public</span>
          </p>
          <p className="mt-1 font-bold text-accent">Answered</p>
          <p className="mt-1">
            A quiet one in the back row let us pray anyway. Two who had slipped out came back, and one finally found words
            for what hurts. <span className="text-accent">#Intercession</span>
          </p>
          <div className="mt-2 rounded-xl border border-border px-3 py-2">
            <p className="font-bold text-muted">Original prayer</p>
            <p className="text-muted">Sep 12, 2026</p>
            <p className="mt-1">Some people will never type a request or raise a hand. Please pray for the ones who will not ask.</p>
          </div>
          <div className="prayer-actions mt-2 flex items-center">
            <span className="shrink-0">Boost</span>
            <span className="ml-7 shrink-0">Comment</span>
            <span className="pray-hands ml-auto">8.4K prayers · You ×1</span>
          </div>
        </div>
      </div>
    </div>
  );
}

function Choice({
  on,
  label,
  onClick,
  icon,
}: {
  on: boolean;
  label: string;
  onClick: () => void;
  icon?: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={cn(
        "inline-flex h-9 items-center gap-1.5 rounded-full px-4 text-sm font-bold",
        on ? "border border-[#D9A92A] bg-[#F6CC46] text-[#3A2A05]" : "border border-border bg-surface text-fg",
      )}
    >
      {icon}
      {label}
    </button>
  );
}

function MutedUrgent() {
  const muted = usePrayerStore((s) => s.mutedUrgentIds);
  const users = usePrayerStore((s) => s.users);
  const unmute = usePrayerStore((s) => s.unmuteUrgent);
  const people = (muted ?? [])
    .map((id) => users.find((u) => u.id === id))
    .filter((u) => Boolean(u) && !isHiddenUser(u));
  if (people.length === 0) {
    return <p className="mt-2 text-sm text-muted">No one is muted. Urgent prayers still show in your feed.</p>;
  }
  return (
    <ul className="mt-2">
      {people.map((user) => (
        <li key={user!.id} className="flex items-center justify-between gap-3 py-2">
          <span className="min-w-0 truncate text-sm font-semibold">{user!.name}</span>
          <button
            type="button"
            onClick={() => unmute(user!.id)}
            className="h-8 shrink-0 rounded-full border border-border px-3 text-sm font-semibold"
          >
            Unmute {personLabel(user!)}
          </button>
        </li>
      ))}
    </ul>
  );
}

function PrivacyRow({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (next: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className="mt-3 flex w-full items-center justify-between gap-3 py-2 text-left"
    >
      <span className="text-sm font-semibold leading-snug">{label}</span>
      <span
        className={
          checked
            ? "relative h-6 w-11 shrink-0 rounded-full bg-primary"
            : "relative h-6 w-11 shrink-0 rounded-full bg-border"
        }
      >
        <span
          className={
            checked
              ? "absolute top-0.5 left-0.5 size-5 translate-x-5 rounded-full bg-surface"
              : "absolute top-0.5 left-0.5 size-5 rounded-full bg-surface"
          }
        />
      </span>
    </button>
  );
}