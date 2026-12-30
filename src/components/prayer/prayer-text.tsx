import { Link } from "@tanstack/react-router";
import { Fragment } from "react";
import { isHiddenUser } from "@/lib/hidden";
import { usePrayerStore } from "@/lib/store";

const TOKEN = /(@[A-Za-z0-9_]{1,30}|#[A-Za-z][A-Za-z0-9_]{1,30})/g;

export function PrayerText({ text, className }: { text: string; className?: string }) {
  const users = usePrayerStore((s) => s.users);
  const parts = text.split(TOKEN);
  return (
    <p className={className ?? "whitespace-pre-wrap text-[15px] leading-[1.5] text-pretty text-fg"}>
      {parts.map((part, i) => {
        if (part.startsWith("@")) {
          const handle = part.slice(1);
          const user = users.find((u) => u.handle.toLowerCase() === handle.toLowerCase());
          if (user && isHiddenUser(user)) return <Fragment key={`${part}-${i}`} />;
          return (
            <Link
              key={`${part}-${i}`}
              to="/$handle"
              params={{ handle }}
              className="text-primary hover:underline"
              onClick={(e) => e.stopPropagation()}
            >
              {user?.name ?? handle}
            </Link>
          );
        }
        if (part.startsWith("#")) {
          const q = part.slice(1);
          return (
            <Link
              key={`${part}-${i}`}
              to="/search"
              search={{ q }}
              className="text-accent hover:underline"
              onClick={(e) => e.stopPropagation()}
            >
              {part}
            </Link>
          );
        }
        return <Fragment key={i}>{part}</Fragment>;
      })}
    </p>
  );
}

export function ScriptureBlock({ ref, text }: { ref: string; text: string }) {
  return (
    <blockquote className="scripture-callout mt-3 rounded-md border border-border bg-surface-2 px-3.5 py-3">
      <p className="font-serif text-[15px] leading-relaxed text-pretty text-fg italic">“{text}”</p>
      <cite className="mt-1.5 block text-xs not-italic font-medium tracking-wide text-muted">
        {ref}
      </cite>
    </blockquote>
  );
}
