import { useState } from "react";
import { CommentThreadButton, InlineComments } from "@/components/prayer/comment-sheet";
import { PrayHandsButton } from "@/components/prayer/pray-button";
import { BoostButton } from "@/components/prayer/boost-button";
import { cn } from "@/lib/utils";

export function ActionBar({
  prayerId,
  authorId: _authorId,
  prayedCount,
  replyCount,
  allowComments: _allowComments = true,
  replyGroupId,
  onComment,
  largeTargets = false,
  onPrayed,
  onOpenProfile,
  onThreadChange,
  asPublic = false,
  inlineComment: _inlineComment = false,
  commentOpen,
}: {
  prayerId: string;
  authorId: string;
  prayedCount: number;
  replyCount: number;
  /** Kept for callers. The thread still opens so comments can be read. */
  allowComments?: boolean;
  /** Public thread when commenting on a public prayer. */
  replyGroupId?: string;
  /** Prayer room can still observe the thread, but the sheet is the default. */
  onComment?: () => void;
  /** Keep the comment hit area at 44px. */
  largeTargets?: boolean;
  /** Prayer room: after the glow, the room advances. Does not un-pray. */
  onPrayed?: () => void;
  onOpenProfile?: (handle: string) => void;
  onThreadChange?: (open: boolean) => void;
  /** Public/discover view hides group and church boost counts. */
  asPublic?: boolean;
  /** Kept so existing callers compile. Comments always expand inline. */
  inlineComment?: boolean;
  commentOpen?: boolean;
}) {
  const controlled = commentOpen !== undefined;
  const [localOpen, setLocalOpen] = useState(false);
  const open = controlled ? commentOpen : localOpen;

  function setOpen(next: boolean) {
    if (!controlled) setLocalOpen(next);
    onThreadChange?.(next);
    if (next) onComment?.();
  }

  return (
    <div className="mt-1 w-full min-w-0 max-w-full">
      <div className="prayer-actions -mx-2 flex w-[calc(100%+1rem)] min-w-0 max-w-none items-center">
        <BoostButton prayerId={prayerId} asPublic={asPublic} />
        <CommentThreadButton
          prayerId={prayerId}
          count={replyCount}
          replyGroupId={replyGroupId}
          large={largeTargets}
          pressed={open}
          onOpenChange={setOpen}
        />
        <PrayHandsButton prayerId={prayerId} total={prayedCount} onPrayed={onPrayed} className="pray-hands ml-auto shrink-0" />
      </div>
      <div
        data-inline-comments
        className={cn(
          "overflow-hidden transition-[max-height] duration-300 ease-out",
          open ? "max-h-[48rem]" : "pointer-events-none max-h-0",
        )}
      >
        <InlineComments
          prayerId={prayerId}
          replyGroupId={replyGroupId}
          onOpenProfile={onOpenProfile}
          onClose={() => setOpen(false)}
          active={open}
        />
      </div>
    </div>
  );
}
