import { useRouter, Link } from "@tanstack/react-router";
import { ArrowLeft, Bell } from "lucide-react";
import { UserAvatar } from "@/components/user/avatar";
import { useCurrentUser, usePrayerStore, notificationBadgeCount } from "@/lib/store";
import { cn } from "@/lib/utils";

export function HeaderAvatar() {
  const me = useCurrentUser();
  return <UserAvatar user={me} size={32} />;
}

export function PageHeader({
  title,
  subtitle,
  back,
  onBack,
  leading,
  trailing,
  children,
  hideTitleOnMobile = false,
  hideBell = false,
}: {
  title: string;
  subtitle?: string;
  back?: string;
  onBack?: () => void;
  leading?: React.ReactNode;
  trailing?: React.ReactNode;
  children?: React.ReactNode;
  hideTitleOnMobile?: boolean;
  hideBell?: boolean;
}) {
  return (
    <div className="app-topbar sticky top-0 z-40 border-b border-border bg-cream/95 backdrop-blur-xl">
      <div
        className={cn(
          "flex h-14 items-center gap-4 px-4",
          hideTitleOnMobile && "max-md:hidden",
        )}
      >
        {back || onBack ? (
          <BackButton to={back} onBack={onBack} />
        ) : leading ? (
          <div className="shrink-0">{leading}</div>
        ) : null}
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-xl font-semibold leading-tight">{title}</h1>
          {subtitle ? <p className="text-xs text-muted">{subtitle}</p> : null}
        </div>
        {hideBell ? null : <NotificationBell className="md:hidden" />}
        {trailing}
      </div>
      {children}
    </div>
  );
}

export function NotificationBell({ className }: { className?: string }) {
  const me = useCurrentUser();
  const unread = usePrayerStore((s) =>
    notificationBadgeCount(s.notifications, s.followRequests, me?.id ?? "", s.seenAt?.notifications),
  );
  return (
    <Link
      to="/notifications"
      aria-label={unread > 0 ? `Notifications, ${unread} unread` : "Notifications"}
      className={cn("relative flex size-10 shrink-0 items-center justify-center rounded-full text-fg hover:bg-hover", className)}
    >
      <Bell className="size-6" strokeWidth={1.8} fill="none" />
      {unread > 0 ? (
        <span className="absolute top-1 right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#E5484D] px-1 text-[10px] font-bold text-white">
          {unread > 9 ? "9+" : unread}
        </span>
      ) : null}
    </Link>
  );
}

function BackButton({ to, onBack }: { to?: string; onBack?: () => void }) {
  const router = useRouter();
  return (
    <button
      type="button"
      aria-label="Back"
      onClick={() => {
        if (onBack) {
          onBack();
          return;
        }
        if (typeof window !== "undefined" && window.history.length > 1) {
          router.history.back();
        } else if (to) {
          router.history.push(to);
        }
      }}
      className="-ml-2 flex size-9 items-center justify-center rounded-full hover:bg-hover"
    >
      <ArrowLeft className="size-5" />
    </button>
  );
}

export function FeedTabs({
  tabs,
  value,
  onChange,
}: {
  tabs: { id: string; label: string }[];
  value: string;
  onChange: (id: string) => void;
}) {
  return (
    <div className="flex">
      {tabs.map((t) => {
        const active = t.id === value;
        return (
          <button
            key={t.id}
            type="button"
            onClick={() => onChange(t.id)}
            className="relative flex h-13 flex-1 items-center justify-center text-[15px] transition-colors duration-150 hover:bg-hover"
          >
            <span className={cn(active ? "font-bold text-fg" : "font-medium text-muted")}>
              {t.label}
            </span>
            {active ? (
              <span className="profile-tab-line absolute bottom-0 left-1/2 h-1 w-16 -translate-x-1/2 rounded-full bg-primary" />
            ) : null}
          </button>
        );
      })}
    </div>
  );
}
