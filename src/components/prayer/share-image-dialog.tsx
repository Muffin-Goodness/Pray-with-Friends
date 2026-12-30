import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { toast } from "sonner";
import { canSharePrayerImage, downloadPrayerImage, renderPrayerShareImage, sharePrayerImageFile } from "@/lib/share-prayer-image";
import { usePrayerStore } from "@/lib/store";

export function ShareImageHost() {
  const request = usePrayerStore((s) => s.shareImage);
  const close = usePrayerStore((s) => s.setShareImage);
  if (!request || typeof document === "undefined") return null;
  return createPortal(
    <ShareImageDialog
      text={request.text}
      author={request.author}
      date={request.date}
      onClose={() => close(null)}
    />,
    document.body,
  );
}

function ShareImageDialog({
  text,
  author,
  date,
  onClose,
}: {
  text: string;
  author: string;
  date: string;
  onClose: () => void;
}) {
  const [url, setUrl] = useState<string | null>(null);
  const [blob, setBlob] = useState<Blob | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [ready, setReady] = useState(false);
  const canShare = canSharePrayerImage(blob);

  useEffect(() => {
    const timer = window.setTimeout(() => setReady(true), 350);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    let cancelled = false;
    let objectUrl = "";
    void renderPrayerShareImage({ text, author, date })
      .then((next) => {
        if (cancelled) return;
        objectUrl = URL.createObjectURL(next);
        setBlob(next);
        setUrl(objectUrl);
      })
      .catch((err) => {
        console.error("Share as image failed", err);
        if (cancelled) return;
        setError("Couldn’t make the image. Please try again.");
        toast.error("Couldn’t make the image. Please try again.");
      });
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [text, author, date]);

  return (
    <div
      className="fixed inset-0 z-[200] flex items-end justify-center bg-black/40 p-4 sm:items-center"
      onClick={() => {
        if (!ready) return;
        onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="share-image-title"
        className="w-full max-w-md rounded-2xl border border-[#D9A92A] bg-[#FAFAF8] p-4 text-[#1C1915]"
        onClick={(event) => event.stopPropagation()}
      >
        <h2 id="share-image-title" className="text-base font-bold text-[#4FA3D9]">
          Pray with Friends
        </h2>
        <div className="mt-3 overflow-hidden rounded-xl border border-[#D9A92A] bg-white">
          {url ? (
            <img src={url} alt="Prayer card preview" className="block h-auto w-full" />
          ) : (
            <p className="px-4 py-10 text-center text-sm text-[#3A2A05]">{error || "Making your card…"}</p>
          )}
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          {canShare ? (
            <button
              type="button"
              disabled={!blob || busy}
              onClick={() => {
                if (!blob) return;
                setBusy(true);
                void sharePrayerImageFile(blob)
                  .then(() => onClose())
                  .catch((err) => {
                    if (err instanceof DOMException && err.name === "AbortError") return;
                    console.error("Share as image failed", err);
                    toast.error("Couldn’t share the image. You can download it instead.");
                  })
                  .finally(() => setBusy(false));
              }}
              className="h-11 min-w-[7rem] flex-1 rounded-full bg-[#F6CC46] text-sm font-bold text-[#3A2A05] disabled:opacity-50"
            >
              Share
            </button>
          ) : null}
          <button
            type="button"
            disabled={!blob || busy}
            onClick={() => {
              if (!blob) return;
              try {
                downloadPrayerImage(blob);
              } catch (err) {
                console.error("Share as image failed", err);
                toast.error("Couldn’t download the image. Please try again.");
              }
            }}
            className="h-11 min-w-[7rem] flex-1 rounded-full border border-[#D9A92A] bg-white text-sm font-bold text-[#3A2A05] disabled:opacity-50"
          >
            Download
          </button>
          <button
            type="button"
            onClick={onClose}
            className="h-11 rounded-full border border-[#D9A92A] px-4 text-sm font-semibold"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
