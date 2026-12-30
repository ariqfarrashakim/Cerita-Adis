import React, { useState } from "react";
import { Send, Trash2 } from "lucide-react";
import { CommentItem, LIMITS } from "../lib/types";
import { safeUrl } from "../lib/utils";

interface CommentsSectionProps {
  comments: CommentItem[];
  currentUserUid: string;
  canModerate: boolean;
  readOnly?: boolean;
  onAdd: (text: string) => Promise<void>;
  onDelete: (comment: CommentItem) => void;
}

function formatCommentTime(ts?: { seconds?: number }): string {
  if (!ts?.seconds) return "Baru saja";
  const d = new Date(ts.seconds * 1000);
  const now = new Date();
  const sameDay =
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate();
  if (sameDay) {
    return d.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" });
  }
  return d.toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 1).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

export const CommentsSection: React.FC<CommentsSectionProps> = ({
  comments,
  currentUserUid,
  canModerate,
  readOnly = false,
  onAdd,
  onDelete,
}) => {
  const [draft, setDraft] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [brokenAvatars, setBrokenAvatars] = useState<Record<string, boolean>>({});

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = draft.trim().slice(0, LIMITS.commentMax);
    if (!cleaned || submitting) return;
    setSubmitting(true);
    try {
      await onAdd(cleaned);
      setDraft("");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="border-t border-blush-border/60 bg-blush-soft/55 px-5 py-4 flex flex-col gap-3.5">
      {comments.length > 0 ? (
        <ul className="flex flex-col gap-3">
          {comments.map((c) => {
            const avatar = safeUrl(c.createdByPhoto);
            const showImg = avatar && !brokenAvatars[avatar];
            const canDelete = !readOnly && (canModerate || c.createdByUid === currentUserUid);
            return (
              <li key={`${c.capsuleId || "main"}-${c.id}`} className="flex items-start gap-2.5">
                {showImg ? (
                  <img
                    src={avatar}
                    alt={c.createdByName}
                    referrerPolicy="no-referrer"
                    onError={() =>
                      setBrokenAvatars((prev) => ({ ...prev, [avatar]: true }))
                    }
                    className="w-7 h-7 rounded-full object-cover border border-line bg-white shrink-0 mt-0.5"
                  />
                ) : (
                  <span
                    aria-hidden="true"
                    className="w-7 h-7 rounded-full bg-blush border border-blush-border text-blush-ink text-[11px] font-semibold flex items-center justify-center shrink-0 mt-0.5"
                  >
                    {getInitials(c.createdByName)}
                  </span>
                )}

                <div className="flex-1 min-w-0">
                  <div className="flex items-baseline justify-between gap-2">
                    <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 min-w-0">
                      <span className="text-[13px] font-semibold text-ink truncate">
                        {c.createdByName}
                      </span>
                      <span className="text-[11px] text-ink-soft tabular-nums shrink-0">
                        {formatCommentTime(c.createdAt)}
                      </span>
                    </div>
                    {canDelete && (
                      <button
                        type="button"
                        onClick={() => onDelete(c)}
                        aria-label="Hapus komentar"
                        title="Hapus komentar"
                        className="p-1 rounded text-ink-soft hover:text-danger hover:bg-danger-tint transition-colors shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                  <p className="text-[13.5px] leading-relaxed text-[#2F3834] whitespace-pre-wrap break-words mt-0.5">
                    {c.text}
                  </p>
                </div>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="text-xs text-ink-soft">Belum ada komentar. Jadi yang pertama menyapa!</p>
      )}

      {readOnly ? (
        <p className="text-[11.5px] text-ink-soft pt-0.5">
          Mode tamu hanya dapat membaca. Masuk dengan Google untuk ikut berkomentar.
        </p>
      ) : (
        <form onSubmit={(e) => void handleSubmit(e)} className="flex items-center gap-2 pt-0.5">
          <input
            type="text"
            maxLength={LIMITS.commentMax}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Tulis komentar..."
            className="flex-1 h-[38px] rounded-full border border-blush-border bg-white px-4 text-[13.5px] text-ink focus:border-blush-accent focus:outline-none focus:ring-2 focus:ring-blush"
          />
          <button
            type="submit"
            disabled={!draft.trim() || submitting}
            aria-label="Kirim komentar"
            className="h-[38px] px-3.5 rounded-full bg-sage text-white text-xs font-semibold hover:bg-sage-hover transition-colors inline-flex items-center gap-1.5 shrink-0 disabled:opacity-50"
          >
            <Send className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{submitting ? "..." : "Kirim"}</span>
          </button>
        </form>
      )}
    </div>
  );
};
