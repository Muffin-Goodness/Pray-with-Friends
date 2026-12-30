import { cn } from "@/lib/utils";

/** 3D dove: soft shadow, slow breath, and a small wing flutter. The eye stays closed. */
export function DoveLive({
  celebrate = false,
  className,
}: {
  celebrate?: boolean;
  className?: string;
}) {
  return (
    <span className={cn("dove-live", celebrate && "is-celebrating", className)} aria-hidden>
      <span className="dove-live-ground" />
      <span className="dove-live-rig">
        <img src="/dove-3d-restyle-proposed.png" alt="" draggable={false} className="dove-live-img" />
        <span className="dove-live-wing" />
      </span>
      <span className="dove-live-sparks">
        <i className="gold" />
        <i className="sky" />
        <i className="gold sm" />
        <i className="sky sm" />
      </span>
    </span>
  );
}
