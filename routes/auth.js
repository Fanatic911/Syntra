const express = require("express");
const router = express.Router();
const db = require("../utils/db");
const logger = require("../utils/logger");
const { generateCaptcha, verifyCaptcha, renderCaptchaSvg } = require("../utils/captcha");
const { verifyThirdPartyCaptcha } = require("../utils/captchaProviders");
const { getProviderKeys, resolveCaptchaProvider } = require("../utils/env");
const { hashPassword, verifyPassword, isHashed, isStrongPassword, getPasswordStrength, generatePassphrase } = require("../utils/passwords");
const session = require("../utils/session");
const { makeMiddleware } = require("../utils/rateLimit");
const { page, esc } = require("../utils/html");
const path = require("path");
const fs = require("fs");

const loginLim = makeMiddleware(10, 10 * 60 * 1000, r => "login:" + r.ip);
const signupLim = makeMiddleware(5, 15 * 60 * 1000, r => "signup:" + r.ip);

// ── Captcha widget rendering (local / cloudflare / hcaptcha / google) ──────
function renderCaptchaField(settings) {
  const provider = resolveCaptchaProvider(settings.captchaProvider);

  if (provider === "cloudflare") {
    const { siteKey } = getProviderKeys("cloudflare");
    return {
      provider,
      scriptTag: `<script src="https://challenges.cloudflare.com/turnstile/v0/api.js" async defer></script>`,
      fieldHtml: `<label>Security Check</label><div class="cf-turnstile" data-sitekey="${esc(siteKey)}"></div>`,
    };
  }
  if (provider === "hcaptcha") {
    const { siteKey } = getProviderKeys("hcaptcha");
    return {
      provider,
      scriptTag: `<script src="https://js.hcaptcha.com/1/api.js" async defer></script>`,
      fieldHtml: `<label>Security Check</label><div class="h-captcha" data-sitekey="${esc(siteKey)}"></div>`,
    };
  }
  if (provider === "google") {
    const { siteKey } = getProviderKeys("google");
    return {
      provider,
      scriptTag: `<script src="https://www.google.com/recaptcha/api.js" async defer></script>`,
      fieldHtml: `<label>Security Check</label><div class="g-recaptcha" data-sitekey="${esc(siteKey)}"></div>`,
    };
  }

  // Fallback: bundled local captcha
  const cap = generateCaptcha();
  const capSvg = renderCaptchaSvg(cap.text);
  return {
    provider: "local",
    scriptTag: "",
    fieldHtml: `<label>Security Code</label>
      <div class="captcha-wrap">${capSvg}</div>
      <input type="hidden" name="captchaId" value="${cap.id}">
      <input type="text" name="captchaAnswer" placeholder="Enter the code above" autocomplete="off" required>`,
  };
}

async function verifySubmittedCaptcha(settings, req) {
  const provider = resolveCaptchaProvider(settings.captchaProvider);
  if (provider === "local") {
    return verifyCaptcha(req.body.captchaId, req.body.captchaAnswer);
  }
  const fieldName = provider === "google" ? "g-recaptcha-response"
    : provider === "hcaptcha" ? "h-captcha-response"
    : "cf-turnstile-response";
  return verifyThirdPartyCaptcha(provider, req.body[fieldName], req.ip);
}

router.get("/Login", (req, res) => {
  const settings = db.getSettings();
  const err = req.query.error || "";
  const msg = req.query.msg || "";
  const body = `<div class="auth-box">
    <h2>Login</h2>
    ${msg ? `<p class="msg-ok">${esc(msg)}</p>` : ""}
    ${err ? `<p class="msg-err">${esc(err)}</p>` : ""}
    <form method="POST" action="/Login">
      <label>Username</label><input type="text" name="username" autocomplete="username" required>
      <label>Password</label><input type="password" name="password" autocomplete="current-password" required>
      <button type="submit" class="btn-pri full">Login</button>
    </form>
    <p class="auth-link">No account? <a href="/SignUp">Sign up</a></p>
  </div>`;
  res.send(page("Login", body, null, settings));
});

router.post("/Login", loginLim, (req, res) => {
  const { username, password } = req.body;
  const user = db.getUserByUsername((username || "").trim());
  if (!user || !verifyPassword(password, user.Password)) {
    return res.redirect("/Login?error=Invalid+username+or+password");
  }
  if (user.Banned) return res.redirect("/Login?error=Account+is+banned");
  if (user.Timeout && new Date(user.Timeout) > new Date()) {
    return res.redirect("/Login?error=Account+is+timed+out");
  }

  // Transparently upgrade legacy plaintext passwords to hashed on next login.
  if (!isHashed(user.Password)) {
    user.Password = hashPassword(password);
  }

  const { token } = session.createSession(user);
  res.cookie(session.COOKIE_NAME, token, session.cookieOptions());
  logger.logConnection(user.Username, req.ip);
  res.redirect("/");
});

router.get("/SignUp", (req, res) => {
  const settings = db.getSettings();
  if (!settings.signupActive) return res.redirect("/Login?error=Registration+is+disabled");
  const err = req.query.error || "";
  const captcha = settings.captchaActive ? renderCaptchaField(settings) : null;
  const body = `<div class="auth-box">
    <h2>Create Account</h2>
    ${err ? `<p class="msg-err">${esc(err)}</p>` : ""}
    <form method="POST" action="/SignUp">
      <label>Username</label>
      <input type="text" name="username" autocomplete="username" required maxlength="30" pattern="[a-zA-Z0-9_]{3,30}">
      <small>3-30 characters, letters/numbers/underscore only</small>
      
      <label>Password</label>
      <div class="password-input-group">
        <input type="password" id="password" name="password" autocomplete="new-password" required minlength="12">
        <button type="button" class="btn-generate" onclick="generatePassword()">Generate</button>
      </div>
      <small id="pwd-strength" style="display:none;margin-top:5px;">Strength: <span id="strength-meter" style="font-weight:bold;"></span></small>
      <ul style="font-size:12px;color:#666;margin:8px 0;">
        <li>✓ At least 12 characters</li>
        <li>✓ Uppercase letters (A-Z)</li>
        <li>✓ Lowercase letters (a-z)</li>
        <li>✓ Numbers (0-9)</li>
        <li>✓ Special characters (!@#$%^&*)</li>
      </ul>
      
      ${captcha ? captcha.fieldHtml : ""}
      <button type="submit" class="btn-pri full">Create Account</button>
    </form>
    <p class="auth-link">Have an account? <a href="/Login">Login</a></p>
  </div>
  <style>
    .password-input-group { display: flex; gap: 5px; align-items: center; margin-bottom: 5px; }
    .password-input-group input { flex: 1; }
    .btn-generate { padding: 6px 12px; font-size: 12px; }
    #strength-meter { padding: 2px 8px; border-radius: 3px; }
    .strength-very-weak { background: #d32f2f; color: white; }
    .strength-weak { background: #f57c00; color: white; }
    .strength-fair { background: #fbc02d; color: #333; }
    .strength-good { background: #7cb342; color: white; }
    .strength-strong { background: #388e3c; color: white; }
  </style>
  <script>
    const pwdInput = document.getElementById('password');
    const strengthMeter = document.getElementById('strength-meter');
    const strengthDisplay = document.getElementById('pwd-strength');
    
    if (pwdInput) {
      pwdInput.addEventListener('input', function() {
        if (this.value.length > 0) {
          strengthDisplay.style.display = 'block';
          checkPasswordStrength(this.value);
        } else {
          strengthDisplay.style.display = 'none';
        }
      });
    }
    
    function generatePassword() {
      fetch('/api/generate-passphrase')
        .then(r => r.json())
        .then(d => {
          pwdInput.value = d.passphrase;
          pwdInput.dispatchEvent(new Event('input'));
        })
        .catch(() => alert('Error generating passphrase'));
    }
    
    function checkPasswordStrength(pwd) {
      fetch('/api/check-password-strength', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: pwd })
      })
      .then(r => r.json())
      .then(d => {
        const classes = 'strength-' + d.level.toLowerCase().replace(' ', '-');
        strengthMeter.className = classes;
        strengthMeter.textContent = d.level;
      });
    }
  </script>${captcha ? captcha.scriptTag : ""}`;
  res.send(page("Sign Up", body, null, settings));
});

router.post("/SignUp", signupLim, async (req, res) => {
  const settings = db.getSettings();
  if (!settings.signupActive) return res.redirect("/Login?error=Registration+is+disabled");
  if (settings.captchaActive) {
    const ok = await verifySubmittedCaptcha(settings, req);
    if (!ok) return res.redirect("/SignUp?error=Invalid+captcha+code");
  }
  const { username, password } = req.body;
  const u = (username || "").trim();
  if (!u || u.length < 3 || u.length > 30 || !/^[a-zA-Z0-9_]+$/.test(u)) {
    return res.redirect("/SignUp?error=Username+must+be+3-30+characters+(letters,+numbers,+underscore)");
  }
  if (!isStrongPassword(password)) {
    return res.redirect("/SignUp?error=Password+too+weak:+min+12+chars,+uppercase,+lowercase,+number,+special+character");
  }
  if (db.getUserByUsername(u)) return res.redirect("/SignUp?error=Username+already+taken");

  const id = db.getNextUserId();
  const user = {
    Id: id, Username: u, Password: hashPassword(password), Banned: false, Grade: "User",
    Bio: "", Links: [], JoinedAt: new Date().toISOString(), Timeout: null, TokenActive: []
  };
  db.saveUser(user);
  const def = db.getDefaultPfp();
  const dest = path.join(db.DEFAULT_DIR, String(id), "pfp.png");
  if (fs.existsSync(def)) fs.copyFileSync(def, dest);

  const { token } = session.createSession(user);
  res.cookie(session.COOKIE_NAME, token, session.cookieOptions());
  logger.logSignup(u, req.ip);
  res.redirect("/");
});

router.get("/Logout", (req, res) => {
  const raw = req.cookies[session.COOKIE_NAME];
  const user = session.getUserByToken(raw);
  if (user) logger.logLogout(user.Username, req.ip);
  session.revokeSession(raw);
  res.clearCookie(session.COOKIE_NAME);
  res.redirect("/Login");
});

router.get("/api/generate-passphrase", (req, res) => {
  const passphrase = generatePassphrase();
  res.json({ passphrase });
});

router.post("/api/check-password-strength", (req, res) => {
  const { password } = req.body;
  if (!password || typeof password !== 'string') {
    return res.json({ level: 'Very Weak', score: 0 });
  }
  const { score, level } = getPasswordStrength(password);
  const isStrong = isStrongPassword(password);
  res.json({ level, score, isStrong });
});

module.exports = router;
