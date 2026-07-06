const express = require("express");
const router = express.Router();
const db = require("../utils/db");
const { page, esc } = require("../utils/html");
const { requireAdmin } = require("../middleware/auth");
const logger = require("../utils/logger");

const CAPTCHA_PROVIDERS = ["local", "cloudflare", "hcaptcha", "google"];
const CAPTCHA_PROVIDER_LABELS = { local: "Local", cloudflare: "Cloudflare Turnstile", hcaptcha: "hCaptcha", google: "Google reCAPTCHA" };

router.get("/admin", requireAdmin, (req, res) => {
  const settings = db.getSettings();
  const user = req.user;
  const users = db.getAllUsers().sort((a, b) => a.Id - b.Id);
  const threads = db.getThreads();
  const cats = db.getCategories();
  const msg = req.query.msg || "";
  const err = req.query.err || "";

  function tog(label, key) {
    const on = !!settings[key];
    return `<form method="POST" action="/admin/toggle" style="display:inline">
      <input type="hidden" name="key" value="${key}">
      <button type="submit" class="toggle-btn ${on?"tog-on":"tog-off"}">${label}: ${on?"ON":"OFF"}</button>
    </form>`;
  }

  const toggles = `<div class="toggle-grid">
    ${tog("Site","siteActive")}${tog("Signup","signupActive")}${tog("Captcha","captchaActive")}
    ${tog("Posting","postingActive")}${tog("Commenting","commentingActive")}${tog("Liking","likingActive")}
    ${tog("Deleting","deletingActive")}${tog("Banning","banningActive")}
  </div>`;

  const usersHtml = `<table class="db-table">
    <thead><tr><th>ID</th><th>Username</th><th>Grade</th><th>Status</th><th>Sessions</th><th>Folder</th><th>Actions</th></tr></thead>
    <tbody>${users.map(u => {
      const timedOut = u.Timeout && new Date(u.Timeout) > new Date();
      const sessionCount = Array.isArray(u.TokenActive) ? u.TokenActive.length : 0;
      return `<tr>
        <td>${u.Id}</td>
        <td><a href="/users/${u.Id}/profile">${esc(u.Username)}</a></td>
        <td><span class="${u.Grade==="Admin"?"badge-admin":"muted"}">${u.Grade}</span></td>
        <td>${u.Banned?'<span class="badge badge-danger">Banned</span>':timedOut?'<span class="badge badge-warn">Timed Out</span>':'<span class="muted">Active</span>'}</td>
        <td class="muted">${sessionCount}</td>
        <td class="muted" style="font-size:11px">${u.Grade==="Admin"?"Admin/":"Default/"}${u.Id}</td>
        <td class="action-cell">
          <button class="btn-xs" onclick="adminAction('ban','${u.Id}','${esc(u.Username)}')">${u.Banned?"Unban":"Ban"}</button>
          <button class="btn-xs" onclick="adminAction('timeout','${u.Id}','${esc(u.Username)}')">Timeout</button>
          <button class="btn-xs" onclick="adminAction('rename','${u.Id}','${esc(u.Username)}')">Rename</button>
          <button class="btn-xs" onclick="adminAction('promote','${u.Id}','${esc(u.Username)}')">${u.Grade==="Admin"?"Demote":"Promote"}</button>
          <button class="btn-xs" onclick="adminAction('resettoken','${u.Id}','${esc(u.Username)}')">Reset Sessions</button>
          <button class="btn-xs btn-danger" onclick="adminAction('deleteallposts','${u.Id}','${esc(u.Username)}')">Del Posts</button>
          <button class="btn-xs btn-danger" onclick="adminAction('deleteaccount','${u.Id}','${esc(u.Username)}')">Del Account</button>
        </td>
      </tr>`;
    }).join("")}</tbody>
  </table>`;

  const threadsHtml = `<table class="db-table">
    <thead><tr><th>Thread</th><th>Category</th><th>Pinned</th><th>Locked</th><th>Posts</th><th>Actions</th></tr></thead>
    <tbody>${threads.map(t => {
      const count = db.getAllPosts(t.name).length;
      return `<tr>
        <td><a href="/thread/${encodeURIComponent(t.name)}">${esc(t.name)}</a></td>
        <td>${esc(t.category)}</td>
        <td>${t.pinned?"Yes":"No"}</td>
        <td>${t.locked?"Yes":"No"}</td>
        <td>${count}</td>
        <td class="action-cell">
          <button class="btn-xs" onclick="threadAction('pin','${esc(t.name)}',${t.pinned})">${t.pinned?"Unpin":"Pin"}</button>
          <button class="btn-xs" onclick="threadAction('lock','${esc(t.name)}',${t.locked})">${t.locked?"Unlock":"Lock"}</button>
          <button class="btn-xs btn-danger" onclick="threadAction('delete','${esc(t.name)}',false)">Delete</button>
        </td>
      </tr>`;
    }).join("")}</tbody>
  </table>`;

  const captchaProviderOptions = CAPTCHA_PROVIDERS.map(p =>
    `<option value="${p}"${settings.captchaProvider===p?" selected":""}>${CAPTCHA_PROVIDER_LABELS[p]}</option>`
  ).join("");

  const body = `
    ${msg ? `<p class="msg-ok">${esc(msg)}</p>` : ""}
    ${err ? `<p class="msg-err">${esc(err)}</p>` : ""}
    <div class="admin-tabs">
      <button class="tab-btn active" onclick="showTab('controls')">Controls</button>
      <button class="tab-btn" onclick="showTab('users')">Users</button>
      <button class="tab-btn" onclick="showTab('threads')">Threads</button>
      <button class="tab-btn" onclick="showTab('db')">Database</button>
    </div>

    <div id="tab-controls" class="tab-panel">
      <div class="card"><div class="card-head"><strong>Site Controls</strong></div>${toggles}</div>

      <div class="card" style="margin-top:16px">
        <div class="card-head"><strong>Captcha Provider</strong></div>
        <form method="POST" action="/admin/settings/captcha" style="display:flex;gap:8px;align-items:flex-end">
          <div><label>Provider</label><select name="captchaProvider">${captchaProviderOptions}</select></div>
          <button type="submit" class="btn-pri">Save</button>
        </form>
        <p class="muted" style="margin-top:8px;font-size:11px">Cloudflare/hCaptcha/Google require valid keys in your .env file. If the keys are missing or invalid, Syntra automatically falls back to the local captcha.</p>
      </div>

      <div class="card" style="margin-top:16px">
        <div class="card-head"><strong>Session Duration</strong></div>
        <form method="POST" action="/admin/settings/session" style="display:flex;gap:8px;align-items:flex-end">
          <div><label>Token expiry (minutes)</label><input type="number" name="tokenExpiryMinutes" min="1" value="${Number(settings.tokenExpiryMinutes) || 60}" style="width:120px"></div>
          <button type="submit" class="btn-pri">Save</button>
        </form>
      </div>

      <div class="card" style="margin-top:16px">
        <div class="card-head"><strong>Create Thread</strong></div>
        <form method="POST" action="/admin/thread/create" style="display:flex;gap:8px;align-items:flex-end">
          <div><label>Name</label><input type="text" name="name" required maxlength="60" pattern="[a-zA-Z0-9 _-]+" title="Letters, numbers, spaces, - and _ only"></div>
          <div><label>Category</label><select name="category">${cats.map(c=>`<option>${esc(c)}</option>`).join("")}</select></div>
          <button type="submit" class="btn-pri">Create</button>
        </form>
      </div>
      <div class="card" style="margin-top:16px">
        <div class="card-head"><strong>Create Category</strong></div>
        <form method="POST" action="/admin/category/create" style="display:flex;gap:8px;align-items:flex-end">
          <div><label>Name</label><input type="text" name="name" required></div>
          <button type="submit" class="btn-pri">Create</button>
        </form>
      </div>
    </div>

    <div id="tab-users" class="tab-panel" style="display:none">
      <div class="card"><div class="card-head"><strong>All Users</strong></div>${usersHtml}</div>
    </div>

    <div id="tab-threads" class="tab-panel" style="display:none">
      <div class="card"><div class="card-head"><strong>All Threads</strong></div>${threadsHtml}</div>
    </div>

    <div id="tab-db" class="tab-panel" style="display:none">
      <div class="card">
        <div class="card-head"><strong>Database Browser</strong></div>
        <div id="db-browser"><p class="muted">Loading...</p></div>
      </div>
      <div class="card" style="margin-top:16px" id="file-viewer-box" style="display:none">
        <div class="card-head"><strong>File Viewer</strong> <span id="file-viewer-path" class="muted"></span></div>
        <pre id="file-viewer-content" style="background:#111;padding:14px;border-radius:4px;overflow:auto;max-height:500px;font-size:12px;color:#ccc"></pre>
      </div>
    </div>
  `;
  res.send(page("Admin Panel", body, user, settings));
});

router.post("/admin/toggle", requireAdmin, (req, res) => {
  const allowed = ["siteActive","signupActive","captchaActive","postingActive","commentingActive","likingActive","deletingActive","banningActive"];
  const { key } = req.body;
  if (!allowed.includes(key)) return res.redirect("/admin");
  const s = db.getSettings();
  s[key] = !s[key];
  db.saveSettings(s);
  logger.logSiteToggle(`${key}=${s[key]}`, req.user.Username);
  res.redirect("/admin");
});

router.post("/admin/settings/captcha", requireAdmin, (req, res) => {
  const provider = req.body.captchaProvider;
  if (!CAPTCHA_PROVIDERS.includes(provider)) return res.redirect("/admin?err=Invalid+captcha+provider");
  const s = db.getSettings();
  s.captchaProvider = provider;
  db.saveSettings(s);
  logger.logAdminAction("CAPTCHA_PROVIDER=" + provider, req.user.Username);
  res.redirect("/admin?msg=Captcha+provider+updated");
});

router.post("/admin/settings/session", requireAdmin, (req, res) => {
  const mins = parseInt(req.body.tokenExpiryMinutes, 10);
  if (!Number.isFinite(mins) || mins < 1) return res.redirect("/admin?err=Invalid+session+duration");
  const s = db.getSettings();
  s.tokenExpiryMinutes = mins;
  db.saveSettings(s);
  logger.logAdminAction("TOKEN_EXPIRY=" + mins + "min", req.user.Username);
  res.redirect("/admin?msg=Session+duration+updated");
});

router.post("/admin/thread/create", requireAdmin, (req, res) => {
  const { name, category } = req.body;
  const n = (name || "").trim();
  if (!n) return res.redirect("/admin?err=Thread+name+required");
  if (!db.isSafeName(n)) return res.redirect("/admin?err=Thread+name+may+only+contain+letters,+numbers,+spaces,+-+and+_");
  db.createThread(n, { category: category || "Community" });
  logger.logThreadCreate(n, req.user.Username);
  res.redirect("/admin?msg=Thread+created");
});

router.post("/admin/category/create", requireAdmin, (req, res) => {
  const { name } = req.body;
  if (!name || !name.trim()) return res.redirect("/admin");
  db.createCategory(name.trim());
  res.redirect("/admin?msg=Category+created");
});

router.post("/admin/reopen", requireAdmin, (req, res) => {
  const s = db.getSettings();
  s.siteActive = true;
  db.saveSettings(s);
  res.redirect("/");
});

module.exports = router;
