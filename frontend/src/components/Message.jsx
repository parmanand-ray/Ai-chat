import { memo, useEffect, useRef, useState } from "react";
import Markdown from "./Markdown";
import { copyText } from "../lib/clipboard";
import { AlertIcon, CheckIcon, CopyIcon, EditIcon, Logo, RefreshIcon } from "./Icons";

// Touch screens pe buttons 40px (ungli ke liye), mouse wale desktop pe compact (pointer-fine)
// Chhota icon button jo message ke neeche actions me use hota hai
function ActionButton({ label, onClick, children, disabled }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      title={label}
      aria-label={label}
      className="grid size-10 place-items-center rounded-lg text-zinc-500 pointer-fine:size-8 transition hover:bg-zinc-100 hover:text-zinc-900 focus-visible:outline-2 focus-visible:outline-violet-500 disabled:pointer-events-none disabled:opacity-40 dark:text-zinc-400 dark:hover:bg-white/10 dark:hover:text-zinc-100"
    >
      {children}
    </button>
  );
}

function CopyButton({ text }) {
  const [copied, setCopied] = useState(false);
  return (
    <ActionButton
      label={copied ? "Copied" : "Copy message"}
      onClick={async () => {
        if (await copyText(text)) {
          setCopied(true);
          setTimeout(() => setCopied(false), 1500);
        }
      }}
    >
      {copied ? <CheckIcon className="size-4" /> : <CopyIcon className="size-4" />}
    </ActionButton>
  );
}

// Jab tak pehla tukda nahi aata, ye "soch raha hoon" wale dots dikhte hain
function TypingDots() {
  return (
    <div className="flex items-center gap-1 py-2" aria-label="AI is typing">
      {[0, 150, 300].map((d) => (
        <span
          key={d}
          className="size-2 animate-bounce rounded-full bg-zinc-400 dark:bg-zinc-500"
          style={{ animationDelay: `${d}ms` }}
        />
      ))}
    </div>
  );
}

// Error card — code ke hisaab se thoda extra help text
function ErrorCard({ error, onRetry, canRetry }) {
  const hint =
    error.code === "AI_NOT_CONFIGURED"
      ? "The site owner needs to set the GEMINI_API_KEY environment variable on the backend."
      : error.code === "NETWORK"
        ? "The free server may be asleep — wait 30–40 seconds, then press Retry."
        : null;
  return (
    <div
      role="alert"
      className="mt-2 flex gap-3 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-200"
    >
      <AlertIcon className="mt-0.5 size-5 shrink-0" />
      <div className="min-w-0 flex-1">
        <p className="font-medium">{error.message}</p>
        {hint && <p className="mt-1 text-red-700/80 dark:text-red-200/70">{hint}</p>}
        {canRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="mt-2 inline-flex min-h-10 items-center gap-1.5 rounded-lg bg-red-600 px-3 text-xs pointer-fine:min-h-8 font-semibold text-white transition hover:bg-red-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-500"
          >
            <RefreshIcon className="size-3.5" /> Retry
          </button>
        )}
      </div>
    </div>
  );
}

function Message({ message, isLastUser, isLastAssistant, busy, onRegenerate, onEditSubmit }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(message.content);
  const editRef = useRef(null);

  // Edit mode khulte hi textarea pe focus aur cursor end me
  useEffect(() => {
    if (editing && editRef.current) {
      const el = editRef.current;
      el.focus();
      el.setSelectionRange(el.value.length, el.value.length);
    }
  }, [editing]);

  // ---------- User ka message (right side bubble) ----------
  if (message.role === "user") {
    if (editing) {
      return (
        <div className="flex justify-end">
          <div className="w-full max-w-[85%] rounded-2xl border border-zinc-200 bg-white p-3 shadow-sm dark:border-white/10 dark:bg-zinc-900">
            <label htmlFor={`edit-${message.id}`} className="sr-only">
              Edit message
            </label>
            <textarea
              id={`edit-${message.id}`}
              ref={editRef}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Escape") setEditing(false);
                if (e.key === "Enter" && !e.shiftKey && draft.trim()) {
                  e.preventDefault();
                  setEditing(false);
                  onEditSubmit(draft.trim());
                }
              }}
              rows={Math.min(8, draft.split("\n").length + 1)}
              maxLength={8000}
              className="w-full resize-none bg-transparent text-[15px] text-zinc-900 outline-none dark:text-zinc-100"
            />
            <div className="mt-2 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditing(false)}
                className="min-h-10 rounded-lg px-3 text-sm font-medium text-zinc-600 pointer-fine:min-h-8 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-white/10"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!draft.trim()}
                onClick={() => {
                  setEditing(false);
                  onEditSubmit(draft.trim());
                }}
                className="min-h-10 rounded-lg bg-zinc-900 px-3 text-sm font-semibold pointer-fine:min-h-8 text-white hover:bg-zinc-700 disabled:opacity-40 dark:bg-white dark:text-zinc-900 dark:hover:bg-zinc-200"
              >
                Save & send
              </button>
            </div>
          </div>
        </div>
      );
    }

    return (
      <div className="group flex flex-col items-end">
        <div className="max-w-[85%] whitespace-pre-wrap break-words rounded-2xl rounded-br-md bg-zinc-900 px-4 py-2.5 text-[15px] leading-relaxed text-white dark:bg-zinc-800">
          {message.content}
        </div>
        {/* Actions hover pe dikhte hain (mobile pe hamesha) */}
        <div className="mt-1 flex gap-0.5 opacity-100 transition pointer-fine:sm:opacity-0 pointer-fine:sm:group-focus-within:opacity-100 pointer-fine:sm:group-hover:opacity-100">
          <CopyButton text={message.content} />
          {isLastUser && (
            <ActionButton
              label="Edit message"
              disabled={busy}
              onClick={() => {
                setDraft(message.content);
                setEditing(true);
              }}
            >
              <EditIcon className="size-4" />
            </ActionButton>
          )}
        </div>
      </div>
    );
  }

  // ---------- AI ka message (left side, avatar + markdown) ----------
  const showDots = message.streaming && !message.content;
  return (
    <div className="group flex gap-3 sm:gap-4">
      <Logo className="mt-0.5 size-8" />
      <div className="min-w-0 flex-1">
        {showDots ? (
          <TypingDots />
        ) : (
          message.content && (
            <div className={message.streaming ? "streaming" : undefined}>
              <Markdown content={message.content} />
            </div>
          )
        )}

        {message.stopped && !message.error && (
          <p className="mt-1 text-xs italic text-zinc-500 dark:text-zinc-400">Response stopped.</p>
        )}

        {message.error && <ErrorCard error={message.error} onRetry={onRegenerate} canRetry={isLastAssistant && !busy} />}

        {!message.streaming && (message.content || isLastAssistant) && !message.error && (
          <div className="mt-1 -ml-1.5 flex gap-0.5">
            {message.content && <CopyButton text={message.content} />}
            {isLastAssistant && (
              <ActionButton label="Regenerate response" onClick={onRegenerate} disabled={busy}>
                <RefreshIcon className="size-4" />
              </ActionButton>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export default memo(Message);
