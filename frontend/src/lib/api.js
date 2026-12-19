// Backend se baat karne wale helpers — health check aur streaming chat.

// VITE_API_URL set ho to wahi use karo ("" = same origin).
// Set na ho to: live static site (ai-chat-bot-y6lj) purane live backend ko call kare,
// baaki har jagah (local dev proxy / backend khud frontend serve kare) same origin.
const LIVE_FRONTEND_HOST = "ai-chat-bot-y6lj.onrender.com";
const LIVE_BACKEND_URL = "https://ai-chat-oqf2.onrender.com";
const envUrl = import.meta.env.VITE_API_URL;
export const API_BASE = (
  envUrl !== undefined ? envUrl : window.location.hostname === LIVE_FRONTEND_HOST ? LIVE_BACKEND_URL : ""
).replace(/\/$/, "");

// Backend ka error code + message ek saath rakhne ke liye custom error
export class ChatError extends Error {
  constructor(message, code = "UNKNOWN", retryAfter) {
    super(message);
    this.code = code;
    this.retryAfter = retryAfter;
  }
}

export async function fetchHealth() {
  const res = await fetch(`${API_BASE}/api/health`);
  if (!res.ok) throw new Error("health check failed");
  return res.json();
}

/**
 * Chat ko stream karo. Har naye text tukde pe onDelta(text) call hota hai.
 * signal se request beech me rok sakte hain (Stop button).
 */
export async function streamChat({ messages, persona, signal, onDelta }) {
  let res;
  try {
    res = await fetch(`${API_BASE}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ messages, persona }),
      signal,
    });
  } catch (err) {
    if (err.name === "AbortError") throw err;
    // fetch hi fail = internet ya server down
    throw new ChatError(
      "Server se connect nahi ho pa raha. Internet check karein ya thodi der baad try karein (free server jaagne me ~30s le sakta hai).",
      "NETWORK"
    );
  }

  // Stream shuru hone se pehle ka error JSON me aata hai
  if (!res.ok) {
    let data = {};
    try {
      data = await res.json();
    } catch {
      /* JSON nahi mila to default message chalega */
    }
    throw new ChatError(
      data.error || `Server error (${res.status}). Please dobara try karein.`,
      data.code || `HTTP_${res.status}`,
      data.retryAfter
    );
  }

  // SSE stream padho: events "data: {...}\n\n" se alag hote hain
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let finished = false;

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    let boundary;
    while ((boundary = buffer.indexOf("\n\n")) !== -1) {
      const raw = buffer.slice(0, boundary);
      buffer = buffer.slice(boundary + 2);
      const line = raw.split("\n").find((l) => l.startsWith("data:"));
      if (!line) continue;

      let event;
      try {
        event = JSON.parse(line.slice(5).trim());
      } catch {
        continue; // tuta hua event ignore
      }
      if (event.type === "delta") onDelta(event.text);
      else if (event.type === "error") throw new ChatError(event.error, event.code);
      else if (event.type === "done") finished = true;
    }
  }

  // Stream bina "done" ke band ho gaya — connection beech me tuta
  if (!finished) {
    throw new ChatError("Jawab beech me ruk gaya (connection toot gaya). Regenerate karke dekhein.", "INCOMPLETE");
  }
}
