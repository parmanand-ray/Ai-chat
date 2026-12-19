import { useState } from "react";
import { ChatIcon, CheckIcon, CloseIcon, EditIcon, Logo, MoonIcon, PlusIcon, SearchIcon, SidebarIcon, SunIcon, TrashIcon } from "./Icons";

// Ek conversation ki row — click = open, pencil = rename, trash = delete (confirm ke saath)
function ConversationItem({ conv, active, disabled, onSelect, onRename, onDelete }) {
  const [mode, setMode] = useState("view"); // "view" | "rename" | "confirm"
  const [title, setTitle] = useState(conv.title);

  function saveRename() {
    const t = title.trim();
    if (t) onRename(conv.id, t.slice(0, 80));
    setMode("view");
  }

  if (mode === "rename") {
    return (
      <li className="flex items-center gap-1 rounded-xl bg-zinc-200/70 px-2 py-1.5 dark:bg-white/10">
        <label htmlFor={`rename-${conv.id}`} className="sr-only">
          Rename chat
        </label>
        <input
          id={`rename-${conv.id}`}
          autoFocus
          value={title}
          maxLength={80}
          onChange={(e) => setTitle(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") saveRename();
            if (e.key === "Escape") setMode("view");
          }}
          onBlur={saveRename}
          className="min-w-0 flex-1 rounded-md bg-white px-2 py-2 text-sm text-zinc-900 outline-none ring-2 ring-violet-500/60 dark:bg-zinc-900 dark:text-zinc-100"
        />
      </li>
    );
  }

  if (mode === "confirm") {
    return (
      <li className="flex items-center gap-2 rounded-xl bg-red-50 px-3 py-2 text-sm dark:bg-red-500/10">
        <span className="min-w-0 flex-1 truncate text-red-700 dark:text-red-300">Delete this chat?</span>
        <button
          type="button"
          onClick={() => onDelete(conv.id)}
          className="grid size-10 place-items-center rounded-md pointer-fine:md:size-7 text-red-600 hover:bg-red-100 dark:text-red-300 dark:hover:bg-red-500/20"
          aria-label="Confirm delete"
        >
          <CheckIcon className="size-4" />
        </button>
        <button
          type="button"
          onClick={() => setMode("view")}
          className="grid size-10 place-items-center rounded-md pointer-fine:md:size-7 text-zinc-500 hover:bg-zinc-200 dark:hover:bg-white/10"
          aria-label="Cancel delete"
        >
          <CloseIcon className="size-4" />
        </button>
      </li>
    );
  }

  return (
    <li className="group relative">
      <button
        type="button"
        onClick={() => onSelect(conv.id)}
        aria-current={active ? "page" : undefined}
        className={`flex w-full items-center gap-2.5 min-h-11 rounded-xl px-3 py-2 pr-24 text-left text-sm pointer-fine:md:min-h-0 pointer-fine:md:pr-16 transition focus-visible:outline-2 focus-visible:outline-violet-500 ${
          active
            ? "bg-zinc-200/80 font-medium text-zinc-900 dark:bg-white/10 dark:text-white"
            : "text-zinc-600 hover:bg-zinc-200/50 dark:text-zinc-400 dark:hover:bg-white/5 dark:hover:text-zinc-200"
        }`}
      >
        <ChatIcon className="size-4 shrink-0 opacity-60" />
        <span className="truncate">{conv.title}</span>
      </button>
      {/* Rename/Delete — hover ya active pe dikhte hain */}
      <div
        className={`absolute inset-y-0 right-1.5 flex items-center gap-0.5 ${
          active ? "opacity-100" : "opacity-100 pointer-fine:md:opacity-0 pointer-fine:md:group-focus-within:opacity-100 pointer-fine:md:group-hover:opacity-100"
        }`}
      >
        <button
          type="button"
          disabled={disabled}
          onClick={() => {
            setTitle(conv.title);
            setMode("rename");
          }}
          className="grid size-10 place-items-center rounded-md pointer-fine:md:size-7 text-zinc-500 hover:bg-zinc-300/60 hover:text-zinc-900 disabled:opacity-30 dark:hover:bg-white/10 dark:hover:text-white"
          aria-label={`Rename ${conv.title}`}
        >
          <EditIcon className="size-3.5" />
        </button>
        <button
          type="button"
          disabled={disabled}
          onClick={() => setMode("confirm")}
          className="grid size-10 place-items-center rounded-md pointer-fine:md:size-7 text-zinc-500 hover:bg-red-100 hover:text-red-600 disabled:opacity-30 dark:hover:bg-red-500/15 dark:hover:text-red-300"
          aria-label={`Delete ${conv.title}`}
        >
          <TrashIcon className="size-3.5" />
        </button>
      </div>
    </li>
  );
}

export default function Sidebar({
  conversations,
  activeId,
  busy,
  open,
  collapsed,
  status,
  theme,
  onToggleTheme,
  onSelect,
  onNew,
  onRename,
  onDelete,
  onClose,
  onCollapse,
}) {
  const [query, setQuery] = useState("");
  const q = query.trim().toLowerCase();
  // Search: title ya kisi message me text mile
  const list = q
    ? conversations.filter(
        (c) => c.title.toLowerCase().includes(q) || c.messages.some((m) => m.content.toLowerCase().includes(q))
      )
    : conversations;

  return (
    <>
      {/* Mobile pe sidebar ke peeche ka kaala parda — click karo to band */}
      <div
        onClick={onClose}
        aria-hidden="true"
        className={`fixed inset-0 z-30 bg-black/40 backdrop-blur-sm transition-opacity md:hidden ${
          open ? "opacity-100" : "pointer-events-none opacity-0"
        }`}
      />
      <aside
        id="sidebar"
        aria-label="Conversations"
        className={`fixed inset-y-0 left-0 z-40 flex w-[280px] max-w-[85vw] flex-col border-r border-zinc-200 bg-zinc-50 transition-transform duration-300 md:static md:z-auto md:max-w-none md:translate-x-0 dark:border-white/10 dark:bg-[#0e0e15] ${
          open ? "translate-x-0" : "-translate-x-full"
        } ${collapsed ? "md:hidden" : ""}`}
      >
        <div className="flex items-center justify-between px-4 pb-2 pt-4">
          <div className="flex items-center gap-2.5">
            <Logo className="size-8" />
            <span className="text-base font-semibold tracking-tight text-zinc-900 dark:text-white">AI Chat</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="grid size-10 place-items-center rounded-lg text-zinc-500 hover:bg-zinc-200 md:hidden dark:hover:bg-white/10"
            aria-label="Close sidebar"
          >
            <CloseIcon />
          </button>
          <button
            type="button"
            onClick={onCollapse}
            className="hidden size-9 place-items-center rounded-lg text-zinc-500 hover:bg-zinc-200 md:grid dark:hover:bg-white/10"
            aria-label="Collapse sidebar"
            title="Collapse sidebar"
          >
            <SidebarIcon />
          </button>
        </div>

        <div className="space-y-2 px-3 py-2">
          <button
            type="button"
            onClick={onNew}
            className="flex w-full items-center gap-2 rounded-xl border border-zinc-200 bg-white px-3 py-2.5 text-sm font-medium text-zinc-900 shadow-sm transition hover:border-violet-300 hover:shadow focus-visible:outline-2 focus-visible:outline-violet-500 dark:border-white/10 dark:bg-white/5 dark:text-zinc-100 dark:hover:border-violet-500/50"
          >
            <PlusIcon className="size-4" /> New chat
            <kbd className="ml-auto hidden rounded border border-zinc-200 px-1.5 font-sans text-[10px] font-normal text-zinc-400 lg:inline dark:border-white/10">
              Ctrl+Shift+O
            </kbd>
          </button>
          <div className="relative">
            <SearchIcon className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-zinc-400" />
            <label htmlFor="chat-search" className="sr-only">
              Search chats
            </label>
            <input
              id="chat-search"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search chats"
              className="w-full rounded-xl bg-zinc-200/60 py-2.5 pl-9 pr-3 text-sm text-zinc-900 outline-none placeholder:text-zinc-500 focus:ring-2 focus:ring-violet-500/40 dark:bg-white/5 dark:text-zinc-100"
            />
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-2">
          <p className="px-3 pb-1.5 text-xs font-medium uppercase tracking-wider text-zinc-400 dark:text-zinc-500">Chats</p>
          {list.length === 0 ? (
            <p className="px-3 py-4 text-sm text-zinc-500">{q ? "Koi chat nahi mili." : "Abhi koi chat nahi hai."}</p>
          ) : (
            <ul className="space-y-0.5">
              {list.map((c) => (
                <ConversationItem
                  key={c.id}
                  conv={c}
                  active={c.id === activeId}
                  disabled={busy}
                  onSelect={onSelect}
                  onRename={onRename}
                  onDelete={onDelete}
                />
              ))}
            </ul>
          )}
        </nav>

        {/* Neeche: AI status + theme toggle */}
        <div className="flex items-center justify-between gap-2 border-t border-zinc-200 px-4 py-3 dark:border-white/10">
          <div className="flex min-w-0 items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400">
            <span className={`size-2 shrink-0 rounded-full ${status.dot}`} aria-hidden="true" />
            <span className="truncate">{status.label}</span>
          </div>
          <button
            type="button"
            onClick={onToggleTheme}
            className="flex min-h-10 items-center gap-1.5 rounded-lg px-3 text-xs font-medium pointer-fine:md:min-h-8 text-zinc-600 hover:bg-zinc-200 focus-visible:outline-2 focus-visible:outline-violet-500 dark:text-zinc-300 dark:hover:bg-white/10"
            aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
          >
            {theme === "dark" ? <SunIcon className="size-4" /> : <MoonIcon className="size-4" />}
            {theme === "dark" ? "Light" : "Dark"}
          </button>
        </div>
      </aside>
    </>
  );
}
