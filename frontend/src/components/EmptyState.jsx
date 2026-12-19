import { Logo } from "./Icons";

// Naye chat pe dikhne wali screen — greeting + kuch ready-made sawaal
const SUGGESTIONS = [
  { title: "Explain a concept", prompt: "React me useEffect kaise kaam karta hai? Simple example ke saath samjhao." },
  { title: "Write some code", prompt: "Write a JavaScript function to debounce another function, with comments." },
  { title: "Plan something", prompt: "Mujhe 3 din ka Jaipur trip plan karke do, budget friendly." },
  { title: "Polish my writing", prompt: "Rewrite this professionally: 'bhai kal leave chahiye, ghar pe kaam hai'" },
];

export default function EmptyState({ personaLabel, onPick }) {
  return (
    <div className="mx-auto my-auto flex w-full max-w-3xl flex-col items-center px-4 py-8 text-center">
      {/* Landscape phone pe logo chhupa do, suggestions ko jagah mile */}
      <Logo className="size-14 [@media(max-height:480px)]:hidden" />
      <h1 className="mt-5 text-2xl [@media(max-height:480px)]:mt-0 font-semibold tracking-tight text-zinc-900 sm:text-3xl dark:text-white">
        Aaj kis cheez me help karun?
      </h1>
      <p className="mt-2 text-sm text-zinc-500 dark:text-zinc-400">
        Mode: <span className="font-medium text-zinc-700 dark:text-zinc-200">{personaLabel}</span> · Hindi, English ya
        Hinglish — jaise chaho poochho
      </p>

      <div className="mt-8 grid w-full gap-3 sm:grid-cols-2">
        {/* Mobile pe sirf pehle 2 suggestions, taaki screen bhari-bhari na lage */}
        {SUGGESTIONS.map((s, i) => (
          <button
            key={s.title}
            type="button"
            onClick={() => onPick(s.prompt)}
            className={`${i > 1 ? "hidden sm:block" : ""} group rounded-2xl border border-zinc-200 bg-white p-4 text-left transition hover:-translate-y-0.5 hover:border-violet-300 hover:shadow-md focus-visible:outline-2 focus-visible:outline-violet-500 dark:border-white/10 dark:bg-zinc-900/60 dark:hover:border-violet-500/50`}
          >
            <span className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">{s.title}</span>
            <span className="mt-1 line-clamp-2 block text-sm text-zinc-500 dark:text-zinc-400">{s.prompt}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
