// Simple in-memory rate limiter
const buckets = {};

function rateLimit(key, maxRequests, windowMs) {
  const now = Date.now();
  if (!buckets[key]) buckets[key] = [];
  // Remove old entries
  buckets[key] = buckets[key].filter(t => now - t < windowMs);
  if (buckets[key].length >= maxRequests) return false;
  buckets[key].push(now);
  return true;
}

// Cleanup every 5 minutes
setInterval(() => {
  const now = Date.now();
  for (const k of Object.keys(buckets)) {
    buckets[k] = buckets[k].filter(t => now - t < 10 * 60 * 1000);
    if (buckets[k].length === 0) delete buckets[k];
  }
}, 5 * 60 * 1000);

function makeMiddleware(maxRequests, windowMs, keyFn) {
  return function(req, res, next) {
    const key = keyFn ? keyFn(req) : req.ip;
    if (!rateLimit(key, maxRequests, windowMs)) {
      if (req.method === "POST" && req.headers["content-type"] && req.headers["content-type"].includes("json")) {
        return res.status(429).json({ error: "Too many requests. Please wait before trying again." });
      }
      return res.status(429).send(`<!DOCTYPE html><html><head><title>Rate Limited - Syntra</title><link rel="stylesheet" href="/css/style.css"></head><body><div class="container"><h1 style="color:#f88;margin-top:40px">Rate Limited</h1><p style="color:#888;margin-top:10px">Too many requests. Please wait before trying again.</p><a href="/" class="btn" style="margin-top:14px">Return home</a></div></body></html>`);
    }
    next();
  };
}

module.exports = { rateLimit, makeMiddleware };
