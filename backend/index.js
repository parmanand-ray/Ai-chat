// AI Chatbot ka backend — Express server jo Gemini se jawab stream karke frontend ko bhejta hai.
// API key sirf yahin server pe rehti hai, browser tak kabhi nahi jaati.
import "dotenv/config";
import express from "express";
import cors from "cors";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GoogleGenAI } from "@google/genai";
import { getSystemPrompt, PERSONAS } from "./lib/personas.js";
import { createRateLimiter } from "./lib/rateLimit.js";
import { mockStream } from "./lib/mock.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// ---------- Config (sab kuch env se, code me koi secret nahi) ----------
const PORT = Number(process.env.PORT) || 3000;
const GEMINI_API_KEY = process.env.GEMINI_API_KEY?.trim();
const GEMINI_MODEL = process.env.GEMINI_MODEL?.trim() || "gemini-2.5-flash";
// Mock mode sirf tab jab AI_MOCK=true ho — default band hai
const AI_MOCK = process.env.AI_MOCK === "true";

// Input limits — bahut lamba message ya history Gemini quota kha jaati hai
const MAX_MESSAGE_CHARS = 8000; // ek message ki max length
const MAX_HISTORY_MESSAGES = 20; // AI ko sirf last 20 messages ka context bhejo
const MAX_TOTAL_CHARS = 40000; // poori history ka total limit

// CORS: CORS_ORIGIN me comma se alag origins. Na diya ho to live frontend + local dev allow.
const DEFAULT_ORIGINS = [
  "https://ai-chat-bot-y6lj.onrender.com",
  "http://localhost:5173",
  "http://localhost:5204",
];
const allowedOrigins = (process.env.CORS_ORIGIN || "")
  .split(",")
  .map((o) => o.trim().replace(/\/$/, ""))
  .filter(Boolean);
const ORIGINS = allowedOrigins.length ? allowedOrigins : DEFAULT_ORIGINS;

// Gemini client sirf tab banao jab key mile
const ai = GEMINI_API_KEY ? new GoogleGenAI({ apiKey: GEMINI_API_KEY }) : null;

const app = express();
app.set("trust proxy", 1); // Render proxy ke peeche hai — asli client IP ke liye zaroori
app.disable("x-powered-by");

app.use(
  cors({
    origin(origin, callback) {
      // Same-origin / curl requests me Origin header nahi hota — unhe allow karo
      if (!origin || ORIGINS.includes(origin)) return callback(null, true);
      return callback(null, false);
    },
  })
);
app.use(express.json({ limit: "200kb" }));

// ---------- Helper: Gemini error ko user-friendly message me badlo ----------
function getRetrySeconds(error) {
  // Gemini message me kabhi "retry in 58s" aata hai — wahi seconds nikal lo
  const match = (error?.message || "").match(/retry in (\d+)/i);
  return match ? Number(match[1]) : 60;
}

function describeAiError(error) {
  const status = error?.status;
  const message = error?.message || "";

  if (status === 429 || /quota|RESOURCE_EXHAUSTED/i.test(message)) {
    const retryAfter = getRetrySeconds(error);
    return {
      status: 429,
      code: "QUOTA_EXCEEDED",
      retryAfter,
      error: `AI ki free limit abhi khatam ho gayi hai. ${retryAfter} second baad dobara try karein.`,
    };
  }
  if (
    status === 401 ||
    status === 403 ||
    /API key not valid|API_KEY_INVALID|PERMISSION_DENIED/i.test(message)
  ) {
    return {
      status: 502,
      code: "INVALID_API_KEY",
      error: "Server ki AI API key galat ya expire ho gayi hai. Admin ko batayein.",
    };
  }
  if (status === 503 || /overloaded|UNAVAILABLE/i.test(message)) {
    return {
      status: 503,
      code: "AI_BUSY",
      error: "AI model abhi busy hai. Thodi der baad try karein.",
    };
  }
  return {
    status: 500,
    code: "AI_ERROR",
    error: "AI se jawab lene me dikkat aayi. Please dobara try karein.",
  };
}

// ---------- Helper: request body validate karo ----------
function validateMessages(body) {
  const { messages } = body || {};
  if (!Array.isArray(messages) || messages.length === 0) {
    return { error: "messages array zaroori hai." };
  }

  // Sirf last N messages lo, aur har ek ka shape check karo
  const recent = messages.slice(-MAX_HISTORY_MESSAGES);
  let total = 0;
  const clean = [];
  for (const m of recent) {
    if (!m || (m.role !== "user" && m.role !== "assistant")) {
      return { error: "Har message ka role 'user' ya 'assistant' hona chahiye." };
    }
    if (typeof m.content !== "string" || !m.content.trim()) continue; // khaali skip
    if (m.content.length > MAX_MESSAGE_CHARS) {
      return { error: `Message bahut lamba hai (max ${MAX_MESSAGE_CHARS} characters).` };
    }
    total += m.content.length;
    clean.push({ role: m.role, content: m.content });
  }

  if (total > MAX_TOTAL_CHARS) {
    return { error: "Conversation bahut lambi ho gayi hai. Naya chat shuru karein." };
  }
  // Gemini ko aakhri message user ka hi chahiye
  if (!clean.length || clean[clean.length - 1].role !== "user") {
    return { error: "Aakhri message user ka hona chahiye." };
  }
  return { messages: clean };
}

// ---------- Routes ----------

// Health check — frontend isse pata karta hai ki AI configured hai ya nahi
app.get("/api/health", (req, res) => {
  res.json({
    ok: true,
    aiConfigured: Boolean(ai) || AI_MOCK,
    mock: AI_MOCK,
    model: AI_MOCK ? "mock" : GEMINI_MODEL,
    personas: Object.entries(PERSONAS).map(([id, p]) => ({ id, label: p.label })),
  });
});

// Chat endpoint — 1 minute me max 20 requests per IP
const chatLimiter = createRateLimiter({ windowMs: 60_000, max: 20 });

app.post("/api/chat", chatLimiter, async (req, res) => {
  const { messages, error } = validateMessages(req.body);
  if (error) {
    return res.status(400).json({ success: false, code: "BAD_REQUEST", error });
  }

  // Key nahi hai aur mock bhi band — saaf error bhejo, UI isko achhe se dikhata hai
  if (!ai && !AI_MOCK) {
    return res.status(503).json({
      success: false,
      code: "AI_NOT_CONFIGURED",
      error: "AI key configure nahi hai. Server pe GEMINI_API_KEY set karein.",
    });
  }

  // User ne "Stop" dabaya ya tab band kiya to Gemini call bhi rok do (quota bachega)
  const controller = new AbortController();
  res.on("close", () => {
    if (!res.writableEnded) controller.abort();
  });

  let stream;
  try {
    if (AI_MOCK) {
      stream = mockStream(messages[messages.length - 1].content, controller.signal);
    } else {
      // Gemini format: role "assistant" ko "model" kehte hain
      const contents = messages.map((m) => ({
        role: m.role === "assistant" ? "model" : "user",
        parts: [{ text: m.content }],
      }));
      stream = await ai.models.generateContentStream({
        model: GEMINI_MODEL,
        contents,
        config: {
          systemInstruction: getSystemPrompt(req.body.persona),
          abortSignal: controller.signal,
        },
      });
    }
  } catch (err) {
    // Stream shuru hone se pehle ka error — normal JSON response me bhej sakte hain
    if (controller.signal.aborted) return;
    console.error("Gemini API Error:", err?.status, err?.message);
    const { status, ...info } = describeAiError(err);
    if (info.retryAfter) res.set("Retry-After", String(info.retryAfter));
    return res.status(status).json({ success: false, ...info });
  }

  // Server-Sent Events: har tukda "data: {...}\n\n" format me jaata hai
  res.status(200).set({
    "Content-Type": "text/event-stream; charset=utf-8",
    "Cache-Control": "no-cache, no-transform",
    Connection: "keep-alive",
    "X-Accel-Buffering": "no", // proxy buffering band, taaki tukde turant pahunche
  });
  res.flushHeaders();
  const send = (payload) => res.write(`data: ${JSON.stringify(payload)}\n\n`);

  try {
    for await (const chunk of stream) {
      if (controller.signal.aborted) break;
      const text = chunk?.text;
      if (text) send({ type: "delta", text });
    }
    if (!controller.signal.aborted) send({ type: "done" });
  } catch (err) {
    // Beech stream me error — SSE event ke through batao
    if (!controller.signal.aborted) {
      console.error("Gemini stream error:", err?.status, err?.message);
      const info = describeAiError(err);
      send({ type: "error", code: info.code, error: info.error });
    }
  } finally {
    res.end();
  }
});

// Unknown /api route ka 404 JSON
app.use("/api", (req, res) => {
  res.status(404).json({ success: false, error: "API route nahi mila." });
});

// ---------- Frontend serve karo (agar build maujood hai) ----------
// Isse ek hi Render service pe frontend + backend dono chal sakte hain.
const distDir = path.resolve(__dirname, "../frontend/dist");
if (fs.existsSync(path.join(distDir, "index.html"))) {
  app.use(express.static(distDir));
  // React app ke saare routes index.html pe jaayein
  app.get(/^(?!\/api).*/, (req, res) => res.sendFile(path.join(distDir, "index.html")));
} else {
  app.get("/", (req, res) => res.send("AI Chatbot API chal raha hai ✅"));
}

// JSON parse error jaise problems ke liye last error handler
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  const status = err.status || err.statusCode || 500;
  if (status >= 500) console.error(err);
  res.status(status).json({
    success: false,
    error: status === 413 ? "Request bahut badi hai." : status < 500 ? "Galat request." : "Server error.",
  });
});

app.listen(PORT, () => {
  console.log(`Server port ${PORT} pe chal raha hai`);
  if (AI_MOCK) console.log("⚠️  AI_MOCK=true — asli Gemini nahi, nakli jawab aayenge (sirf dev ke liye)");
  else if (!ai) console.log("⚠️  GEMINI_API_KEY set nahi hai — chat 'AI key not configured' error dega");
});
