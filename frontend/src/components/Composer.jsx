import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import { SendIcon, StopIcon } from "./Icons";

export const MAX_CHARS = 8000; // backend ki limit ke barabar

// Neeche wala input box — apne aap lamba hota hai, Enter = send, Shift+Enter = nayi line
const Composer = forwardRef(function Composer({ onSend, onStop, busy, disabled }, ref) {
  const [text, setText] = useState("");
  const taRef = useRef(null);

  // Parent (App) bahar se focus kar sake ya text daal sake (suggestion click pe)
  useImperativeHandle(ref, () => ({
    focus: () => taRef.current?.focus(),
    setText: (t) => {
      setText(t);
      requestAnimationFrame(() => taRef.current?.focus());
    },
  }));

  // Text ke hisaab se textarea ki height adjust karo (max ~8 lines)
  useEffect(() => {
    const el = taRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 220)}px`;
  }, [text]);

  const trimmed = text.trim();
  const canSend = !busy && !disabled && trimmed.length > 0 && text.length <= MAX_CHARS;

  function submit() {
    if (!canSend) return;
    onSend(trimmed);
    setText("");
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
      className="relative rounded-3xl border border-zinc-200 bg-white p-2 shadow-lg shadow-zinc-900/5 transition focus-within:border-violet-400 focus-within:ring-4 focus-within:ring-violet-500/10 dark:border-white/10 dark:bg-zinc-900 dark:shadow-black/30 dark:focus-within:border-violet-500/60"
    >
      <label htmlFor="composer" className="sr-only">
        Message
      </label>
      <div className="flex items-end gap-2">
        <textarea
          id="composer"
          ref={taRef}
          value={text}
          rows={1}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            // IME (Hindi typing tools) composition ke beech Enter ko ignore karo
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              submit();
            }
          }}
          placeholder="Kuch bhi poochiye…"
          className="max-h-[220px] min-h-[44px] flex-1 resize-none bg-transparent px-3 py-2.5 text-[15px] text-zinc-900 outline-none placeholder:text-zinc-400 dark:text-zinc-100 dark:placeholder:text-zinc-500"
        />
        {busy ? (
          <button
            type="button"
            onClick={onStop}
            aria-label="Stop generating"
            title="Stop generating"
            className="grid size-11 shrink-0 place-items-center rounded-full bg-zinc-900 text-white transition hover:bg-zinc-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-500 dark:bg-white dark:text-zinc-900 dark:hover:bg-zinc-200"
          >
            <StopIcon />
          </button>
        ) : (
          <button
            type="submit"
            disabled={!canSend}
            aria-label="Send message"
            title="Send message"
            className="grid size-11 shrink-0 place-items-center rounded-full bg-gradient-to-br from-violet-600 to-fuchsia-600 text-white shadow-md shadow-violet-600/25 transition hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-500 disabled:cursor-not-allowed disabled:from-zinc-200 disabled:to-zinc-200 disabled:text-zinc-400 disabled:shadow-none dark:disabled:from-zinc-800 dark:disabled:to-zinc-800 dark:disabled:text-zinc-500"
          >
            <SendIcon />
          </button>
        )}
      </div>
      {/* Limit ke paas pahunchne pe counter dikhao */}
      {text.length > MAX_CHARS * 0.8 && (
        <p
          className={`px-3 pt-1 text-right text-xs ${text.length > MAX_CHARS ? "text-red-600 dark:text-red-400" : "text-zinc-500"}`}
          aria-live="polite"
        >
          {text.length.toLocaleString()} / {MAX_CHARS.toLocaleString()}
        </p>
      )}
    </form>
  );
});

export default Composer;
