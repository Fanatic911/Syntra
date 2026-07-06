const path = require("path");
require("dotenv").config({ path: path.join(__dirname, "..", ".env") });

// ── Captcha key validation ───────────────────────────────────────────────
// A key is only considered "valid" if it's present and doesn't look like an
// untouched placeholder from .env.example. This lets an admin switch the
// captcha provider in Settings without crashing the site if the .env keys
// are missing or were never filled in — the app silently falls back to the
// bundled local captcha instead.
function looksLikePlaceholder(v) {
  if (!v) return true;
  const s = v.trim();
  if (!s) return true;
  return /your-|change_this|xxxx|example|placeholder/i.test(s);
}

function isValidKey(v, minLen = 10) {
  return typeof v === "string" && !looksLikePlaceholder(v) && v.trim().length >= minLen;
}

const PROVIDERS = {
  cloudflare: {
    siteKeyEnv: "CLOUDFLARE_TURNSTILE_SITE_KEY",
    secretKeyEnv: "CLOUDFLARE_TURNSTILE_SECRET_KEY",
  },
  hcaptcha: {
    siteKeyEnv: "HCAPTCHA_SITE_KEY",
    secretKeyEnv: "HCAPTCHA_SECRET_KEY",
  },
  google: {
    siteKeyEnv: "GOOGLE_RECAPTCHA_SITE_KEY",
    secretKeyEnv: "GOOGLE_RECAPTCHA_SECRET_KEY",
  },
};

function getProviderKeys(provider) {
  const cfg = PROVIDERS[provider];
  if (!cfg) return null;
  const siteKey = process.env[cfg.siteKeyEnv];
  const secretKey = process.env[cfg.secretKeyEnv];
  if (!isValidKey(siteKey) || !isValidKey(secretKey)) return null;
  return { siteKey, secretKey };
}

// Returns the provider that should actually be used, falling back to
// "local" whenever the configured provider's keys are missing/invalid.
function resolveCaptchaProvider(requestedProvider) {
  if (!requestedProvider || requestedProvider === "local") return "local";
  const keys = getProviderKeys(requestedProvider);
  return keys ? requestedProvider : "local";
}

module.exports = { getProviderKeys, resolveCaptchaProvider, isValidKey };
