const express = require("express");
const router = express.Router();
const db = require("../utils/db");
const logger = require("../utils/logger");
const { generateCaptcha, verifyCaptcha, renderCaptchaSvg } = require("../utils/captcha");
const { makeMiddleware } = require("../utils/rateLimit");
const { page, esc } = require("../utils/html");
const path = require("path");
const fs = require("fs");

const loginLim = makeMiddleware(10, 10 * 60 * 1000, r => "login:" + r.ip);
const signupLim = makeMiddleware(5, 15 * 60 * 1000, r => "signup:" + r.ip);

router.get("/Login", (req, res) => {
  const settings = db.getSettings();
  const err = req.query.error || "";
  const body = `<div class="auth-box">
    <h2>Login</h2>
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
  if (!user || user.Password !== password) return res.redirect("/Login?error=Invalid+username+or+password");
  if (user.Banned) return res.redirect("/Login?error=Account+is+banned");
  if (user.Timeout && new Date(user.Timeout) > new Date()) {
    return res.redirect("/Login?error=Account+is+timed+out");
  }
  res.cookie("userId", user.Id, { httpOnly: true, sameSite: "lax" });
  logger.logConnection(user.Username, req.ip);
  res.redirect("/");
});

router.get("/SignUp", (req, res) => {
  const settings = db.getSettings();
  if (!settings.signupActive) return res.redirect("/Login?error=Registration+is+disabled");
  const err = req.query.error || "";
  const cap = generateCaptcha();
  const capSvg = renderCaptchaSvg(cap.text);
  const body = `<div class="auth-box">
    <h2>Create Account</h2>
    ${err ? `<p class="msg-err">${esc(err)}</p>` : ""}
    <form method="POST" action="/SignUp">
      <label>Username</label><input type="text" name="username" autocomplete="username" required maxlength="30">
      <label>Password</label><input type="password" name="password" autocomplete="new-password" required>
      ${settings.captchaActive ? `
      <label>Security Code</label>
      <div class="captcha-wrap">${capSvg}</div>
      <input type="hidden" name="captchaId" value="${cap.id}">
      <input type="text" name="captchaAnswer" placeholder="Enter the code above" autocomplete="off" required>` : ""}
      <button type="submit" class="btn-pri full">Create Account</button>
    </form>
    <p class="auth-link">Have an account? <a href="/Login">Login</a></p>
  </div>`;
  res.send(page("Sign Up", body, null, settings));
});

router.post("/SignUp", signupLim, (req, res) => {
  const settings = db.getSettings();
  if (!settings.signupActive) return res.redirect("/Login?error=Registration+is+disabled");
  const { username, password, captchaId, captchaAnswer } = req.body;
  if (settings.captchaActive && !verifyCaptcha(captchaId, captchaAnswer)) {
    return res.redirect("/SignUp?error=Invalid+captcha+code");
  }
  const u = (username || "").trim();
  if (!u || u.length < 3 || u.length > 30 || !/^[a-zA-Z0-9_]+$/.test(u)) {
    return res.redirect("/SignUp?error=Username+must+be+3-30+characters+(letters,+numbers,+underscore)");
  }
  if (!password || password.length < 6) return res.redirect("/SignUp?error=Password+must+be+at+least+6+characters");
  if (db.getUserByUsername(u)) return res.redirect("/SignUp?error=Username+already+taken");

  const id = db.getNextUserId();
  const user = { Id: id, Username: u, Password: password, Banned: false, Grade: "User", Bio: "", Links: [], JoinedAt: new Date().toISOString(), Timeout: null };
  db.saveUser(user);
  const def = db.getDefaultPfp();
  const dest = path.join(db.DEFAULT_DIR, String(id), "pfp.png");
  if (fs.existsSync(def)) fs.copyFileSync(def, dest);
  res.cookie("userId", user.Id, { httpOnly: true, sameSite: "lax" });
  logger.logSignup(u, req.ip);
  res.redirect("/");
});

router.get("/Logout", (req, res) => {
  const user = db.getUser(req.cookies.userId);
  if (user) logger.logLogout(user.Username, req.ip);
  res.clearCookie("userId");
  res.redirect("/Login");
});

module.exports = router;
