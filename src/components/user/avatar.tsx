import { Link } from "@tanstack/react-router";
import { photoForAudience } from "@/lib/privacy";
import { isGoldMark, oliveGoldGradient } from "@/lib/palette";
import { cn } from "@/lib/utils";
import type { User, Visibility } from "@/lib/types";

/** Default until Byron chooses a photo. A saved photoUrl, including a crop, wins. */
const BYRON_PHOTO = "/avatars/byrontalley.jpg";

function initials(name?: string) {
  const parts = (name ?? "").trim().split(/\s+/).filter(Boolean);
  const a = parts[0]?.[0] ?? "";
  const b = parts.length > 1 ? (parts[parts.length - 1]?.[0] ?? "") : "";
  return (a + b).toUpperCase();
}

function isByron(user: User) {
  return !!user && (user?.id === "u_jordan" || user?.handle === "byrontalley" || user?.name === "Byron Talley");
}

export function UserAvatar({
  user,
  size = 40,
  link = true,
  visibility,
  className,
  beforeNavigate,
}: {
  user: User;
  size?: number;
  link?: boolean;
  visibility?: Visibility;
  className?: string;
  beforeNavigate?: () => void;
}) {
  const byronPhoto = user?.photoUrl?.trim() || BYRON_PHOTO;
  const photo = isByron(user)
    ? photoForAudience({ ...user, photoUrl: byronPhoto, showPhotoOnPublic: user?.showPhotoOnPublic ?? true }, visibility)
    : photoForAudience(user, visibility);
  const gold = !photo && isGoldMark(user?.hue);
  const inner = (
    <span
      className={cn(
        "relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full select-none",
        gold && "gold-glimmer",
        className,
      )}
      style={{
        width: size,
        height: size,
        background: photo || gold ? undefined : oliveGoldGradient(user?.hue),
        boxShadow: "inset 0 0 0 1px rgb(255 255 255 / 0.08)",
      }}
      aria-hidden={!link}
    >
      {photo ? (
        <img src={photo} alt="" className={cn("size-full object-cover", isByron(user) && "object-center")} />
      ) : (
        <>
          <span
            className="absolute inset-0 opacity-40"
            style={{
              backgroundImage: "radial-gradient(circle at 30% 20%, rgba(255,255,255,0.45), transparent 46%)",
            }}
          />
          <span
            className={cn(
              "relative font-semibold tracking-wide",
              gold ? "text-[#3a2a08]" : "text-white",
            )}
            style={{ fontSize: Math.max(11, Math.round(size * 0.34)) }}
          >
            {initials(user?.name)}
          </span>
        </>
      )}
    </span>
  );

  if (!link || !user?.handle) return inner;

  return (
    <Link
      to="/$handle"
      params={{ handle: user?.handle }}
      className="inline-flex min-h-11 min-w-11 shrink-0 cursor-pointer items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
      onClick={(e) => {
        e.stopPropagation();
        if (!beforeNavigate) return;
        e.preventDefault();
        beforeNavigate();
      }}
      aria-label={`${user?.name}'s profile`}
    >
      {inner}
    </Link>
  );
}
