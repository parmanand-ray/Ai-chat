import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Sidebar from "./components/Sidebar";
import Message from "./components/Message";
import Composer from "./components/Composer";
import EmptyState from "./components/EmptyState";
import { AlertIcon, ArrowDownIcon, MenuIcon, PlusIcon, SidebarIcon } from "./components/Icons";
import { useTheme } from "./hooks/useTheme";
import { fetchHealth, streamChat } from "./lib/api";
import {
  loadActiveId,
  loadConversations,
  makeTitle,
  newConversation,
  saveActiveId,
  saveConversations,
  uid,
} from "./lib/storage";

// Backend se personas na mil paaye to ye default list
const DEFAULT_PERSONAS = [
  { id: "assistant", label: "Assistant" },
  { id: "coder", label: "Code Helper" },
  { id: "teacher", label: "Teacher" },
  { id: "writer", label: "Writer" },
];
const HISTORY_LIMIT = 20; // AI ko last 20 messages ka context bhejte hain

export default function App() {
  const { theme, toggleTheme } = useTheme();

  // ---------- State ----------
  const [conversations, setConversations] = useState(loadConversations);
  // activeId null = naya (abhi save nahi hua) chat
  const [activeId, setActiveId] = useState(() => {
    const id = loadActiveId();
    return loadConversations().some((c) => c.id === id) ? id : null;
  });
  const [draftPersona, setDraftPersona] = useState("assistant");
  const [busy, setBusy] = useState(false);
  const [health, setHealth] = useState({ state: "checking" });
  const [personas, setPersonas] = useState(DEFAULT_PERSONAS);
  const [sidebarOpen, setSidebarOpen] = useState(false); // mobile drawer
  const [collapsed, setCollapsed] = useState(false); // desktop collapse
  const [showScrollBtn, setShowScrollBtn] = useState(false);

  const abortRef = useRef(null);
  const scrollRef = useRef(null);
  const atBottomRef = useRef(true);
  const composerRef = useRef(null);
  const latestConvs = useRef(conversations);

  const active = conversations.find((c) => c.id === activeId) || null;
  const messages = useMemo(() => active?.messages ?? [], [active]);
  const persona = active?.persona ?? draftPersona;
  const personaLabel = personas.find((p) => p.id === persona)?.label ?? "Assistant";
  const sorted = useMemo(() => [...conversations].sort((a, b) => b.updatedAt - a.updatedAt), [conversations]);

  // ---------- localStorage me save (thoda ruk ke, taaki streaming me har tukde pe na likhe) ----------
  useEffect(() => {
    latestConvs.current = conversations;
    const t = setTimeout(() => saveConversations(conversations), 400);
    return () => clearTimeout(t);
  }, [conversations]);

  useEffect(() => {
    // Tab band hote waqt turant save — beech ka data na khoye
    const flush = () => saveConversations(latestConvs.current);
    window.addEventListener("pagehide", flush);
    return () => window.removeEventListener("pagehide", flush);
  }, []);

  useEffect(() => saveActiveId(activeId), [activeId]);

  // ---------- Backend health: AI configured hai ya nahi ----------
  useEffect(() => {
    let cancelled = false;
    fetchHealth()
      .then((h) => {
        if (cancelled) return;
        setHealth({ state: h.mock ? "mock" : h.aiConfigured ? "ready" : "nokey", model: h.model });
        if (Array.isArray(h.personas) && h.personas.length) setPersonas(h.personas);
      })
      .catch(() => !cancelled && setHealth({ state: "offline" }));
    return () => {
      cancelled = true;
    };
  }, []);

  const status = {
    checking: { dot: "bg-zinc-400 animate-pulse", label: "Connecting…" },
    ready: { dot: "bg-emerald-500", label: `Online · ${health.model || "Gemini"}` },
    mock: { dot: "bg-amber-500", label: "Mock mode (demo replies)" },
    nokey: { dot: "bg-red-500", label: "AI key not configured" },
    offline: { dot: "bg-red-500", label: "Server offline / waking up" },
  }[health.state];

  // ---------- Auto scroll: user neeche ho tabhi naye text ke saath neeche chalo ----------
  const scrollToBottom = useCallback((smooth = false) => {
    const el = scrollRef.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: smooth ? "smooth" : "auto" });
  }, []);

  useEffect(() => {
    if (atBottomRef.current) scrollToBottom();
  }, [messages, scrollToBottom]);

  function handleScroll() {
    const el = scrollRef.current;
    const nearBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
    atBottomRef.current = nearBottom;
    setShowScrollBtn(!nearBottom);
  }

  // ---------- Conversation update helpers ----------
  const updateConv = useCallback((id, fn) => {
    setConversations((prev) => prev.map((c) => (c.id === id ? fn(c) : c)));
  }, []);

  const updateMsg = useCallback(
    (convId, msgId, fn) =>
      updateConv(convId, (c) => ({ ...c, messages: c.messages.map((m) => (m.id === msgId ? fn(m) : m)) })),
    [updateConv]
  );

  // ---------- Asli kaam: AI se jawab stream karwana ----------
  const runCompletion = useCallback(
    async (convId, history, personaId) => {
      const assistantId = uid();
      updateConv(convId, (c) => ({
        ...c,
        updatedAt: Date.now(),
        messages: [...history, { id: assistantId, role: "assistant", content: "", streaming: true, createdAt: Date.now() }],
      }));

      const controller = new AbortController();
      abortRef.current = controller;
      setBusy(true);
      atBottomRef.current = true;

      // Sirf kaam ke messages bhejo — error wale / khaali hata do
      const payload = history
        .filter((m) => !m.error && m.content.trim())
        .slice(-HISTORY_LIMIT)
        .map((m) => ({ role: m.role, content: m.content }));

      try {
        await streamChat({
          messages: payload,
          persona: personaId,
          signal: controller.signal,
          // Gemini se jawab tukdon me aata hai, har tukda UI me jodte jao
          onDelta: (text) => updateMsg(convId, assistantId, (m) => ({ ...m, content: m.content + text })),
        });
        updateMsg(convId, assistantId, (m) => ({ ...m, streaming: false }));
      } catch (err) {
        if (err.name === "AbortError") {
          // User ne Stop dabaya — jitna aaya utna rakho
          updateMsg(convId, assistantId, (m) => ({ ...m, streaming: false, stopped: true }));
        } else {
          updateMsg(convId, assistantId, (m) => ({
            ...m,
            streaming: false,
            error: { code: err.code || "UNKNOWN", message: err.message || "Kuch gadbad ho gayi." },
          }));
          if (err.code === "AI_NOT_CONFIGURED") setHealth((h) => ({ ...h, state: "nokey" }));
        }
      } finally {
        if (abortRef.current === controller) abortRef.current = null;
        setBusy(false);
      }
    },
    [updateConv, updateMsg]
  );

  const stop = useCallback(() => abortRef.current?.abort(), []);

  function handleSend(text) {
    if (busy) return;
    const userMsg = { id: uid(), role: "user", content: text, createdAt: Date.now() };
    let convId = activeId;
    let history;

    if (!active) {
      // Pehla message — ab conversation list me save karo
      const conv = { ...newConversation(draftPersona), title: makeTitle(text) };
      convId = conv.id;
      history = [userMsg];
      setConversations((prev) => [{ ...conv, messages: history }, ...prev]);
      setActiveId(conv.id);
    } else {
      history = [...active.messages, userMsg];
      if (active.title === "New chat") updateConv(convId, (c) => ({ ...c, title: makeTitle(text) }));
    }
    runCompletion(convId, history, persona);
  }

  // Aakhri AI jawab hata ke dobara mangao
  function handleRegenerate() {
    if (busy || !active) return;
    const lastUserIdx = active.messages.findLastIndex((m) => m.role === "user");
    if (lastUserIdx === -1) return;
    runCompletion(active.id, active.messages.slice(0, lastUserIdx + 1), persona);
  }

  // Aakhri user message edit karke dobara bhejo (uske baad ka sab hat jaata hai)
  function handleEditSubmit(newText) {
    if (busy || !active) return;
    const lastUserIdx = active.messages.findLastIndex((m) => m.role === "user");
    if (lastUserIdx === -1) return;
    const edited = { ...active.messages[lastUserIdx], content: newText };
    runCompletion(active.id, [...active.messages.slice(0, lastUserIdx), edited], persona);
  }

  function handleNewChat() {
    stop();
    setActiveId(null);
    setSidebarOpen(false);
    requestAnimationFrame(() => composerRef.current?.focus());
  }

  function handleSelect(id) {
    if (id !== activeId) stop(); // doosre chat pe jaate hi chalu jawab rok do
    setActiveId(id);
    setSidebarOpen(false);
    atBottomRef.current = true;
  }

  function handleDelete(id) {
    setConversations((prev) => prev.filter((c) => c.id !== id));
    if (id === activeId) setActiveId(null);
  }

  function handlePersonaChange(id) {
    if (active) updateConv(active.id, (c) => ({ ...c, persona: id }));
    else setDraftPersona(id);
  }

  // ---------- Keyboard shortcuts: Ctrl+Shift+O = new chat, Esc = drawer band ----------
  useEffect(() => {
    function onKey(e) {
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === "o") {
        e.preventDefault();
        handleNewChat();
      }
      if (e.key === "Escape") setSidebarOpen(false);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const lastUserId = messages.findLast((m) => m.role === "user")?.id;
  const lastMsg = messages[messages.length - 1];
  const lastAssistantId = lastMsg?.role === "assistant" ? lastMsg.id : null;

  const iconBtn =
    "grid size-10 place-items-center rounded-lg text-zinc-600 transition hover:bg-zinc-100 focus-visible:outline-2 focus-visible:outline-violet-500 dark:text-zinc-300 dark:hover:bg-white/10";

  return (
    <div className="flex h-dvh overflow-hidden bg-white text-zinc-900 dark:bg-[#0b0b12] dark:text-zinc-100">
      <Sidebar
        conversations={sorted}
        activeId={activeId}
        busy={busy}
        open={sidebarOpen}
        collapsed={collapsed}
        status={status}
        theme={theme}
        onToggleTheme={toggleTheme}
        onSelect={handleSelect}
        onNew={handleNewChat}
        onRename={(id, title) => updateConv(id, (c) => ({ ...c, title }))}
        onDelete={handleDelete}
        onClose={() => setSidebarOpen(false)}
        onCollapse={() => setCollapsed(true)}
      />

      <main className="relative flex min-w-0 flex-1 flex-col">
        {/* ---------- Header ---------- */}
        <header className="flex h-14 shrink-0 items-center gap-2 border-b border-zinc-100 px-3 dark:border-white/5">
          <button
            type="button"
            className={`${iconBtn} md:hidden`}
            onClick={() => setSidebarOpen(true)}
            aria-label="Open sidebar"
            aria-controls="sidebar"
            aria-expanded={sidebarOpen}
          >
            <MenuIcon />
          </button>
          {collapsed && (
            <button
              type="button"
              className={`${iconBtn} hidden md:grid`}
              onClick={() => setCollapsed(false)}
              aria-label="Expand sidebar"
              title="Expand sidebar"
            >
              <SidebarIcon />
            </button>
          )}
          <h2 className="min-w-0 flex-1 truncate text-sm font-medium text-zinc-700 dark:text-zinc-200">
            {active?.title ?? "New chat"}
          </h2>

          {/* Persona picker — AI kis role me jawab de */}
          <label htmlFor="persona" className="sr-only">
            Assistant mode
          </label>
          <select
            id="persona"
            value={persona}
            disabled={busy}
            onChange={(e) => handlePersonaChange(e.target.value)}
            className="h-10 max-w-[9.5rem] cursor-pointer rounded-lg border border-zinc-200 bg-white px-2.5 text-sm text-zinc-700 outline-none focus-visible:ring-2 focus-visible:ring-violet-500/50 disabled:opacity-50 dark:border-white/10 dark:bg-zinc-900 dark:text-zinc-200"
          >
            {personas.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))}
          </select>
          <button
            type="button"
            className={`${iconBtn} ${collapsed ? "" : "md:hidden"}`}
            onClick={handleNewChat}
            aria-label="New chat"
            title="New chat"
          >
            <PlusIcon />
          </button>
        </header>

        {/* ---------- Messages ---------- */}
        <div
          ref={scrollRef}
          onScroll={handleScroll}
          className="flex flex-1 flex-col overflow-y-auto overflow-x-hidden"
          role="log"
          aria-live="polite"
          aria-busy={busy}
        >
          {messages.length === 0 ? (
            <EmptyState personaLabel={personaLabel} onPick={(p) => composerRef.current?.setText(p)} />
          ) : (
            <div className="mx-auto w-full max-w-3xl space-y-6 px-4 py-6 sm:px-6">
              {messages.map((m) => (
                <Message
                  key={m.id}
                  message={m}
                  busy={busy}
                  isLastUser={m.id === lastUserId}
                  isLastAssistant={m.id === lastAssistantId}
                  onRegenerate={handleRegenerate}
                  onEditSubmit={handleEditSubmit}
                />
              ))}
            </div>
          )}
        </div>

        {showScrollBtn && messages.length > 0 && (
          <button
            type="button"
            onClick={() => scrollToBottom(true)}
            aria-label="Scroll to latest message"
            className="absolute bottom-32 left-1/2 grid size-9 -translate-x-1/2 place-items-center rounded-full border border-zinc-200 bg-white text-zinc-600 shadow-md hover:bg-zinc-50 dark:border-white/10 dark:bg-zinc-900 dark:text-zinc-300"
          >
            <ArrowDownIcon className="size-4" />
          </button>
        )}

        {/* ---------- Composer ---------- */}
        <div className="shrink-0 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2 sm:px-6">
          <div className="mx-auto w-full max-w-3xl">
            {(health.state === "nokey" || health.state === "offline") && (
              <div
                role="status"
                className="mb-2 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200"
              >
                <AlertIcon className="mt-px size-4 shrink-0" />
                {health.state === "nokey"
                  ? "AI key not configured — server pe GEMINI_API_KEY set hone tak jawab nahi aayenge."
                  : "Server se connect nahi ho pa raha. Free server jaag raha ho sakta hai — thodi der me try karein."}
              </div>
            )}
            <Composer ref={composerRef} onSend={handleSend} onStop={stop} busy={busy} />
            {/* Chhoti height (phone landscape) pe ye note chhupa do, taaki chat ko jagah mile */}
            <p className="mt-2 text-center text-[11px] text-zinc-400 [@media(max-height:480px)]:hidden dark:text-zinc-500">
              AI galti kar sakta hai — zaroori baatein khud verify karein.
              <span className="hidden sm:inline"> Enter = send, Shift + Enter = new line. Chats sirf aapke browser me save hoti hain.</span>
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}
