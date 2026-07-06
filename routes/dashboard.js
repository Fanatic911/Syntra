const express = require("express");
const router = express.Router();
const multer = require("multer");
const path = require("path");
const fs = require("fs");
const db = require("../utils/db");
const { page, esc } = require("../utils/html");
const logger = require("../utils/logger");
const { requireLogin } = require("../middleware/auth");
const { hashPassword, verifyPassword } = require("../utils/passwords");
const session = require("../utils/session");

// Only allow real image types through, checked against the actual upload
// mimetype (not just the filename), to stop disguised HTML/SVG/script
// uploads from being served back as someone's profile picture.
const ALLOWED_IMAGE_TYPES = new Set(["image/png", "image/jpeg", "image/gif", "image/webp"]);

router.get("/dashboard", requireLogin, (req, res) => {
  const settings = db.getSettings();
  const user = req.user;
  const msg = req.query.msg || "";
  const err = req.query.err || "";
  const activeSessions = Array.isArray(user.TokenActive) ? user.TokenActive.length : 0;
  const body = `
    ${msg ? `<p class="msg-ok">${esc(msg)}</p>` : ""}
    ${err ? `<p class="msg-err">${esc(err)}</p>` : ""}
    <div class="dash-grid">
      <div class="card">
        <div class="card-head"><strong>Profile Picture</strong></div>
        <div style="display:flex;align-items:center;gap:14px;margin-bottom:12px">
          <img src="/pfp/${user.Id}" class="pfp-lg" alt="">
        </div>
        <form method="POST" action="/dashboard/pfp" enctype="multipart/form-data">
          <input type="file" name="pfp" accept="image/png,image/jpeg,image/gif,image/webp" required>
          <button type="submit" class="btn-pri" style="margin-top:8px">Upload</button>
        </form>
      </div>
      <div class="card">
        <div class="card-head"><strong>Bio</strong></div>
        <form method="POST" action="/dashboard/bio">
          <textarea name="bio" maxlength="500" rows="4">${esc(user.Bio || "")}</textarea>
          <button type="submit" class="btn-pri" style="margin-top:8px">Save Bio</button>
        </form>
      </div>
      <div class="card">
        <div class="card-head"><strong>Links</strong></div>
        <form method="POST" action="/dashboard/links">
          <input type="text" name="links" value="${esc((user.Links||[]).join(", "))}" placeholder="https://example.com, https://other.com">
          <small class="muted">Separate multiple URLs with commas</small>
          <button type="submit" class="btn-pri" style="margin-top:8px">Save Links</button>
        </form>
      </div>
      <div class="card">
        <div class="card-head"><strong>Change Password</strong></div>
        <form method="POST" action="/dashboard/password">
          <label>Current Password</label>
          <input type="password" name="currentPassword" required>
          <label>New Password</label>
          <input type="password" name="newPassword" required>
          <button type="submit" class="btn-pri" style="margin-top:8px">Change Password</button>
        </form>
      </div>
      <div class="card">
        <div class="card-head"><strong>Sessions</strong></div>
        <p class="muted">Active sessions: ${activeSessions}</p>
        <form method="POST" action="/dashboard/logout-all" onsubmit="return confirm('Disconnect all sessions? You will be logged out everywhere, including here.');">
          <button type="submit" class="btn-sm" style="margin-top:8px">Disconnect All Sessions</button>
        </form>
      </div>
      <div class="card" style="border-color:#c07070">
        <div class="card-head" style="background:linear-gradient(to bottom,#f8dcdc,#f0c0c0);color:#800"><strong>Danger Zone</strong></div>
        <p class="muted">Permanently delete your account and all associated data. This cannot be undone.</p>
        <form method="POST" action="/dashboard/delete" onsubmit="return confirm('PERMANENTLY delete your account? This cannot be undone.');">
          <label>Confirm Password</label>
          <input type="password" name="password" required>
          <button type="submit" class="btn-danger" style="margin-top:8px">Delete My Account</button>
        </form>
      </div>
    </div>`;
  res.send(page("My Profile", body, user, settings));
});

router.post("/dashboard/bio", requireLogin, (req, res) => {
  const user = req.user;
  user.Bio = (req.body.bio || "").trim().substring(0, 500);
  db.saveUser(user);
  res.redirect("/dashboard?msg=Bio+updated");
});

router.post("/dashboard/links", requireLogin, (req, res) => {
  const user = req.user;
  user.Links = (req.body.links || "").split(",").map(s => s.trim()).filter(s => s.startsWith("http")).slice(0, 5);
  db.saveUser(user);
  res.redirect("/dashboard?msg=Links+updated");
});

router.post("/dashboard/password", requireLogin, (req, res) => {
  const user = req.user;
  const { currentPassword, newPassword } = req.body;
  if (!verifyPassword(currentPassword, user.Password)) return res.redirect("/dashboard?err=Incorrect+current+password");
  if (!newPassword || newPassword.length < 6) return res.redirect("/dashboard?err=New+password+must+be+at+least+6+characters");
  user.Password = hashPassword(newPassword);
  db.saveUser(user);
  logger.logPasswordChange(user.Username);
  res.redirect("/dashboard?msg=Password+changed");
});

router.post("/dashboard/logout-all", requireLogin, (req, res) => {
  const user = req.user;
  session.revokeAllSessions(user);
  logger.logAdminAction("SELF_LOGOUT_ALL", user.Username);
  res.clearCookie(session.COOKIE_NAME);
  res.redirect("/Login?msg=All+sessions+disconnected");
});

router.post("/dashboard/delete", requireLogin, (req, res) => {
  const user = req.user;
  if (!verifyPassword(req.body.password, user.Password)) return res.redirect("/dashboard?err=Incorrect+password");
  session.revokeAllSessions(user);
  db.deleteUser(user.Id);
  logger.logDelete("ACCOUNT_SELF", user.Username, user.Username);
  res.clearCookie(session.COOKIE_NAME);
  res.redirect("/Login?msg=Account+deleted");
});

router.post("/dashboard/pfp", requireLogin, (req, res) => {
  const user = req.user;
  const userDir = path.join(user.Grade === "Admin" ? db.ADMIN_DIR : db.DEFAULT_DIR, String(user.Id));
  fs.mkdirSync(userDir, { recursive: true });
  const storage = multer.diskStorage({
    destination: (req2, file, cb) => cb(null, userDir),
    filename: (req2, file, cb) => cb(null, "pfp.png")
  });
  const fileFilter = (req2, file, cb) => {
    cb(null, ALLOWED_IMAGE_TYPES.has(file.mimetype));
  };
  multer({ storage, fileFilter, limits: { fileSize: 2 * 1024 * 1024 } }).single("pfp")(req, res, err => {
    if (err) return res.redirect("/dashboard?err=Upload+failed:+" + encodeURIComponent(err.message));
    if (!req.file) return res.redirect("/dashboard?err=Only+PNG,+JPEG,+GIF+or+WEBP+images+are+allowed");
    logger.logPfpChange(user.Username);
    res.redirect("/dashboard?msg=Profile+picture+updated");
  });
});

// Old path redirect
router.get("/Dashboard/Profile", (req, res) => res.redirect("/dashboard"));

module.exports = router;
