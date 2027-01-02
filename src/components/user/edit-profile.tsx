import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { toast } from "sonner";
import { UserAvatar } from "@/components/user/avatar";
import { canStoreValue } from "@/lib/group-access";
import { usePrayerStore } from "@/lib/store";
import type { User } from "@/lib/types";
import { cn } from "@/lib/utils";

const VIEW = 280;

export function EditProfileDialog({ user, onClose }: { user: User; onClose: () => void }) {
  const update = usePrayerStore((s) => s.updateProfile);
  const [name, setName] = useState(user?.name);
  const [bio, setBio] = useState(user?.bio);
  const [location, setLocation] = useState(user?.location);
  const [photoUrl, setPhotoUrl] = useState(user?.photoUrl);
  const [cropFile, setCropFile] = useState<File | null>(null);
  const [showPhotoOnPublic, setShowPhotoOnPublic] = useState(Boolean(user.showPhotoOnPublic));
  const [showFullNameOnPublic, setShowFullNameOnPublic] = useState(
    Boolean(user.showFullNameOnPublic),
  );

  function save() {
    const nextPhoto = photoUrl?.trim() ? photoUrl : undefined;
    if (nextPhoto?.startsWith("data:") && !canStoreValue(nextPhoto)) {
      toast("Couldn't save that photo. Storage is full, so your previous photo stays.");
      return;
    }
    update({
      name: name?.trim() || user?.name,
      bio,
      location,
      photoUrl: nextPhoto,
      showPhotoOnPublic,
      showFullNameOnPublic,
    });
    toast("Profile saved");
    onClose();
  }

  const preview: User = {
    ...user,
    name: name?.trim() || user?.name,
    photoUrl,
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-overlay pt-[6vh] pb-8">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="edit-title"
        className="w-[min(100%-2rem,540px)] rounded-2xl bg-surface p-4 text-fg shadow-[0_0_0_1px_var(--color-border)]"
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 id="edit-title" className="text-xl font-bold">
            Edit profile
          </h2>
          <button
            type="button"
            onClick={save}
            className="h-9 rounded-full bg-primary px-4 text-sm font-bold text-primary-fg hover:bg-primary-hover"
          >
            Save
          </button>
        </div>

        <div className="mb-4 flex items-center gap-4">
          <UserAvatar user={preview} size={72} link={false} />
          <div className="min-w-0 flex-1">
            <label className="inline-flex h-9 cursor-pointer items-center rounded-full border border-border px-4 text-sm font-bold hover:bg-hover">
              Change photo
              <input
                type="file"
                accept="image/*"
                className="sr-only"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = "";
                  if (file) setCropFile(file);
                }}
              />
            </label>
            {photoUrl ? (
              <button
                type="button"
                className="ml-2 text-sm text-muted hover:underline"
                onClick={() => setPhotoUrl(undefined)}
              >
                Remove
              </button>
            ) : (
              <p className="mt-1 text-xs text-muted">Initials show until you add a photo.</p>
            )}
          </div>
        </div>

        <label className="mb-3 block">
          <span className="text-xs text-muted">Display name</span>
          <input
            value={name}
            onChange={(e) => setName(e.target.value.slice(0, 50))}
            className="mt-1 w-full rounded-md border border-border bg-transparent px-3 py-2 text-sm focus:border-primary focus:outline-none"
          />
        </label>
        <label className="mb-3 block">
          <span className="text-xs text-muted">Bio</span>
          <textarea
            value={bio}
            onChange={(e) => setBio(e.target.value.slice(0, 160))}
            rows={3}
            className="mt-1 w-full resize-none rounded-md border border-border bg-transparent px-3 py-2 text-sm focus:border-primary focus:outline-none"
          />
        </label>
        <label className="mb-4 block">
          <span className="text-xs text-muted">Location</span>
          <input
            value={location}
            onChange={(e) => setLocation(e.target.value.slice(0, 40))}
            className="mt-1 w-full rounded-md border border-border bg-transparent px-3 py-2 text-sm focus:border-primary focus:outline-none"
          />
        </label>

        <fieldset className="rounded-xl border border-border p-3">
          <legend className="px-1 text-xs font-bold text-muted">Public prayer privacy</legend>
          <PrivacyToggle
            label="Allow my profile picture on public prayers"
            checked={showPhotoOnPublic}
            onChange={setShowPhotoOnPublic}
          />
          <PrivacyToggle
            label="Show my first and last name on public prayers"
            checked={showFullNameOnPublic}
            onChange={setShowFullNameOnPublic}
          />
          <p className="mt-2 text-xs leading-relaxed text-muted">
            Off by default. Church and group prayers can still use your photo and full name.
          </p>
        </fieldset>

        <button type="button" onClick={onClose} className="mt-4 text-sm text-muted hover:underline">
          Cancel
        </button>
      </div>
      {cropFile ? (
        <PhotoCropper
          file={cropFile}
          onCancel={() => setCropFile(null)}
          onSave={(url) => {
            setPhotoUrl(url);
            setCropFile(null);
          }}
        />
      ) : null}
    </div>
  );
}

export function PhotoCropper({
  file,
  onCancel,
  onSave,
  title = "Crop photo",
  shape = "circle",
}: {
  file: File;
  onCancel: () => void;
  onSave: (dataUrl: string) => void;
  title?: string;
  shape?: "circle" | "card";
}) {
  const [src, setSrc] = useState<string | null>(null);
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [natural, setNatural] = useState<{ w: number; h: number } | null>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const imgRef = useRef<HTMLImageElement>(null);
  const zoomRef = useRef(1);
  const offsetRef = useRef({ x: 0, y: 0 });
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const drag = useRef<{ x: number; y: number; ox: number; oy: number } | null>(null);
  const pinch = useRef<{ dist: number; zoom: number } | null>(null);

  useEffect(() => {
    const url = URL.createObjectURL(file);
    setSrc(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const viewW = shape === "card" ? 260 : 240;
  const viewH = shape === "card" ? 208 : 240;

  function cover() {
    if (!natural) return 1;
    return Math.max(viewW / natural.w, viewH / natural.h);
  }

  function clamp(next: { x: number; y: number }, z: number) {
    if (!natural) return next;
    const scale = cover() * z;
    const maxX = Math.max(0, (natural.w * scale - viewW) / 2);
    const maxY = Math.max(0, (natural.h * scale - viewH) / 2);
    return {
      x: Math.min(maxX, Math.max(-maxX, next.x)),
      y: Math.min(maxY, Math.max(-maxY, next.y)),
    };
  }

  function apply(z: number, pos: { x: number; y: number }) {
    const nextZoom = Math.min(4, Math.max(1, z));
    const nextPos = clamp(pos, nextZoom);
    zoomRef.current = nextZoom;
    offsetRef.current = nextPos;
    setZoom(nextZoom);
    setOffset(nextPos);
  }

  useEffect(() => {
    const frame = frameRef.current;
    if (!frame) return;
    function onWheel(e: WheelEvent) {
      e.preventDefault();
      const factor = e.deltaY < 0 ? 1.08 : 0.92;
      apply(zoomRef.current * factor, offsetRef.current);
    }
    frame.addEventListener("wheel", onWheel, { passive: false });
    return () => frame.removeEventListener("wheel", onWheel);
  }, [natural]);

  function onPointerDown(e: React.PointerEvent<HTMLDivElement>) {
    e.currentTarget.setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size === 1) {
      drag.current = { x: e.clientX, y: e.clientY, ox: offsetRef.current.x, oy: offsetRef.current.y };
      pinch.current = null;
    } else if (pointers.current.size >= 2) {
      const [a, b] = [...pointers.current.values()];
      pinch.current = { dist: Math.hypot(a.x - b.x, a.y - b.y), zoom: zoomRef.current };
      drag.current = null;
    }
  }

  function onPointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (!pointers.current.has(e.pointerId)) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size >= 2 && pinch.current) {
      const [a, b] = [...pointers.current.values()];
      const dist = Math.hypot(a.x - b.x, a.y - b.y) || 1;
      apply(pinch.current.zoom * (dist / pinch.current.dist), offsetRef.current);
      return;
    }
    if (drag.current) {
      apply(zoomRef.current, {
        x: drag.current.ox + (e.clientX - drag.current.x),
        y: drag.current.oy + (e.clientY - drag.current.y),
      });
    }
  }

  function onPointerUp(e: React.PointerEvent<HTMLDivElement>) {
    pointers.current.delete(e.pointerId);
    if (pointers.current.size < 2) pinch.current = null;
    if (pointers.current.size === 1) {
      const point = [...pointers.current.values()][0]!;
      drag.current = { x: point.x, y: point.y, ox: offsetRef.current.x, oy: offsetRef.current.y };
    } else {
      drag.current = null;
    }
  }

  function exportCrop() {
    const img = imgRef.current;
    if (!img || !natural) return;
    const scale = cover() * zoomRef.current;
    const dispW = natural.w * scale;
    const dispH = natural.h * scale;
    const imgLeft = viewW / 2 + offsetRef.current.x - dispW / 2;
    const imgTop = viewH / 2 + offsetRef.current.y - dispH / 2;
    const sx = (0 - imgLeft) / scale;
    const sy = (0 - imgTop) / scale;
    const sw = viewW / scale;
    const sh = viewH / scale;
    const canvas = document.createElement("canvas");
    canvas.width = shape === "card" ? 640 : 512;
    canvas.height = shape === "card" ? 512 : 512;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);
    onSave(canvas.toDataURL("image/jpeg", 0.72));
  }

  const shown = natural ? { w: natural.w * cover(), h: natural.h * cover() } : null;

  if (typeof document === "undefined") return null;
  return createPortal(
    <div className="fixed inset-0 z-[80] flex items-end justify-center overflow-y-auto bg-black/40 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:items-center">
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="max-h-[min(100%,calc(100dvh-var(--mobile-nav-height)-1.5rem))] w-[min(100%,360px)] overflow-y-auto rounded-2xl bg-surface p-4 text-fg"
      >
        <h3 className="text-lg font-bold">{title}</h3>
        <p className="mt-1 text-sm text-muted">Drag to move. Pinch or scroll to zoom.</p>
        <div
          ref={frameRef}
          className={cn(
            "relative mx-auto mt-4 touch-none overflow-hidden bg-[#163044]",
            shape === "card" ? "aspect-[5/4] w-full max-w-[260px] rounded-2xl" : "size-[min(240px,56vw)] rounded-full",
          )}
          style={shape === "card" ? { width: viewW, height: viewH } : { width: viewW, height: viewH }}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
        >
          {src ? (
            <img
              ref={imgRef}
              src={src}
              alt=""
              draggable={false}
              onLoad={(e) => {
                const el = e.currentTarget;
                setNatural({ w: el.naturalWidth, h: el.naturalHeight });
              }}
              className="absolute top-1/2 left-1/2 max-w-none select-none"
              style={
                shown
                  ? {
                      width: shown.w,
                      height: shown.h,
                      transform: `translate(calc(-50% + ${offset.x}px), calc(-50% + ${offset.y}px)) scale(${zoom})`,
                    }
                  : { width: 1, height: 1 }
              }
            />
          ) : null}
        </div>
        <div className="mt-4 flex justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="h-10 rounded-full border border-border px-4 text-sm font-bold"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={exportCrop}
            disabled={!natural}
            className="h-10 rounded-full bg-primary px-4 text-sm font-bold text-primary-fg disabled:opacity-40"
          >
            Save
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}

function PrivacyToggle({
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
      className="mt-2 flex w-full items-center justify-between gap-3 rounded-lg px-1 py-2 text-left hover:bg-hover"
    >
      <span className="text-sm font-semibold leading-snug">{label}</span>
      <span
        className={cn(
          "relative h-6 w-11 shrink-0 rounded-full transition-colors duration-150",
          checked ? "bg-primary" : "bg-border",
        )}
      >
        <span
          className={cn(
            "absolute top-0.5 left-0.5 size-5 rounded-full bg-surface transition-transform duration-150",
            checked && "translate-x-5",
          )}
        />
      </span>
    </button>
  );
}