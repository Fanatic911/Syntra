const { getProviderKeys } = require("./env");

const VERIFY_URLS = {
  cloudflare: "https://challenges.cloudflare.com/turnstile/v0/siteverify",
  hcaptcha: "https://hcaptcha.com/siteverify",
  google: "https://www.google.com/recaptcha/api/siteverify",
};

// Verifies a third-party captcha response token server-side. Returns false
// on any error, timeout, or missing/invalid configuration — callers should
// treat that as "captcha failed", never as "captcha skipped".
async function verifyThirdPartyCaptcha(provider, token, remoteIp) {
  const keys = getProviderKeys(provider);
  const url = VERIFY_URLS[provider];
  if (!keys || !url || !token) return false;

  const body = new URLSearchParams({ secret: keys.secretKey, response: String(token) });
  if (remoteIp) body.set("remoteip", remoteIp);

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);
    const res = await fetch(url, { method: "POST", body, signal: controller.signal });
    clearTimeout(timeout);
    if (!res.ok) return false;
    const data = await res.json();
    return !!data.success;
  } catch {
    return false;
  }
}

module.exports = { verifyThirdPartyCaptcha };
