// localStorage me conversations save/load karne ke helpers.
// Sab kuch browser me hi rehta hai — koi database nahi.

const KEY = "aichat-conversations-v1";
const ACTIVE_KEY = "aichat-active-id";

export function uid() {
  // crypto.randomUUID purane browsers / http pe na mile to fallback
  return typeof crypto !== "undefined" && crypto.randomUUID
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function loadConversations() {
  try {
    const data = JSON.parse(localStorage.getItem(KEY) || "[]");
    if (!Array.isArray(data)) return [];
    // Reload ke time koi message "streaming" me atka ho to use band maano
    return data.map((c) => ({
      ...c,
      messages: (c.messages || []).map((m) => (m.streaming ? { ...m, streaming: false, stopped: true } : m)),
    }));
  } catch {
    return [];
  }
}

export function saveConversations(conversations) {
  try {
    localStorage.setItem(KEY, JSON.stringify(conversations));
  } catch {
    // Storage full ya private mode — chat chalta rahe, bas save na ho
  }
}

export function loadActiveId() {
  try {
    return localStorage.getItem(ACTIVE_KEY);
  } catch {
    return null;
  }
}

export function saveActiveId(id) {
  try {
    if (id) localStorage.setItem(ACTIVE_KEY, id);
    else localStorage.removeItem(ACTIVE_KEY);
  } catch {
    /* ignore */
  }
}

export function newConversation(persona = "assistant") {
  const now = Date.now();
  return { id: uid(), title: "New chat", persona, messages: [], createdAt: now, updatedAt: now };
}

// Pehle user message se chhota sa title bana do
export function makeTitle(text) {
  const clean = text.replace(/\s+/g, " ").trim();
  return clean.length > 42 ? `${clean.slice(0, 42)}…` : clean || "New chat";
}
