// Chhota sa in-memory rate limiter — har IP ko ek time window me limited requests.
// Free Gemini quota bachane ke liye aur spam rokne ke liye zaroori hai.
// (Ek hi server instance ke liye kaafi hai; multiple instances ho to Redis jaisa store chahiye.)

export function createRateLimiter({ windowMs, max }) {
  const hits = new Map(); // ip -> { count, resetAt }

  // Purani entries har minute saaf karo taaki memory na bhare
  const cleanup = setInterval(() => {
    const now = Date.now();
    for (const [ip, entry] of hits) {
      if (entry.resetAt <= now) hits.delete(ip);
    }
  }, 60_000);
  cleanup.unref(); // process band hone se ye timer na roke

  return function rateLimit(req, res, next) {
    const ip = req.ip || "unknown";
    const now = Date.now();
    let entry = hits.get(ip);

    // Window khatam ho gayi to counter reset
    if (!entry || entry.resetAt <= now) {
      entry = { count: 0, resetAt: now + windowMs };
      hits.set(ip, entry);
    }

    entry.count += 1;

    if (entry.count > max) {
      const retryAfter = Math.ceil((entry.resetAt - now) / 1000);
      res.set("Retry-After", String(retryAfter));
      return res.status(429).json({
        success: false,
        code: "RATE_LIMITED",
        error: `Bahut saare messages ek saath bhej diye. ${retryAfter} second baad dobara try karein.`,
        retryAfter,
      });
    }

    next();
  };
}
