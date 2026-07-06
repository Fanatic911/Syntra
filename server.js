require("./utils/env"); // loads and validates .env (captcha provider keys, etc.)
const express = require("express");
const cookieParser = require("cookie-parser");
const path = require("path");
const fs = require("fs");
const db = require("./utils/db");
const session = require("./utils/session");

const app = express();
const PORT = process.env.PORT || 3000;

// Ensure logs dir exists
const logsDir = path.join(__dirname, "logs");
if (!fs.existsSync(logsDir)) fs.mkdirSync(logsDir, { recursive: true });

// Initialize settings
const settingsPath = path.join(__dirname, "settings.json");
if (!fs.existsSync(settingsPath)) {
  fs.writeFileSync(settingsPath, JSON.stringify({
    siteActive: true, signupActive: true, captchaActive: true,
    postingActive: true, commentingActive: true, likingActive: true,
    deletingActive: true, banningActive: true,
    blockedCountries: [], categories: ["Important", "News", "Community"],
    siteName: "Syntra", siteDescription: "A space of freedom, without oppression.",
    mainAdminId: 1,
    captchaProvider: "local",
    tokenExpiryMinutes: 60
  }, null, 2));
}

// Seed default threads
["Announcements:Important:true","News:News:false","General:Community:false","Politic:Community:false"].forEach(function(s) {
  var parts = s.split(":");
  var name = parts[0], cat = parts[1], pinned = parts[2] === "true";
  var metaPath = path.join(__dirname, "DataBase", "Thread", name, "meta.json");
  if (!fs.existsSync(metaPath)) db.createThread(name, { category: cat, pinned: pinned });
});

// Build the in-memory token index from whatever sessions already exist on
// disk (e.g. after a restart) so logins survive a server reload.
session.rebuildIndex();

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

// Security headers (applied to every response, including static assets)
app.use(function(req, res, next) {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader(
    "Content-Security-Policy",
    "default-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; " +
    "font-src https://fonts.gstatic.com; img-src 'self' data:; " +
    "script-src 'self' 'unsafe-inline' https://challenges.cloudflare.com https://js.hcaptcha.com https://www.google.com https://www.gstatic.com; " +
    "frame-src https://challenges.cloudflare.com https://newassets.hcaptcha.com https://www.google.com;"
  );
  next();
});

app.use(express.static(path.join(__dirname, "public")));

// Site-active gate
app.use(function(req, res, next) {
  var s = db.getSettings();
  var publicPaths = ["/Login","/SignUp","/captcha","/css","/js","/img","/Rules","/Legal","/Privacy","/FAQ","/update","/discord"];
  var isPublic = publicPaths.some(function(p) { return req.path === p || req.path.startsWith(p + "/"); });
  if (!s.siteActive && !isPublic) {
    var user = session.getUserByToken(req.cookies[session.COOKIE_NAME]);
    var isMainAdmin = user && user.Grade === "Admin" && String(user.Id) === String(s.mainAdminId || 1);
    if (isMainAdmin) return next();
    var btn = (user && user.Grade === "Admin") ? '<form method="POST" action="/admin/reopen"><button type="submit" class="btn-pri" style="margin-top:20px">Reopen Site</button></form>' : "";
    return res.send('<!DOCTYPE html><html><head><title>Syntra</title><link rel="stylesheet" href="/css/style.css"></head><body><div class="shutdown-page"><h1>Syntra</h1><p>This forum is currently offline.</p>' + btn + '</div></body></html>');
  }
  next();
});

app.use(require("./routes/captchaRoute"));
app.use(require("./routes/auth"));
app.use(require("./routes/media"));
app.use(require("./routes/static"));
app.use(require("./routes/update"));
app.use(require("./routes/dashboard"));
app.use(require("./routes/admin"));
app.use(require("./routes/adminApi"));
app.use(require("./routes/api"));
app.use(require("./routes/post"));
app.use(require("./routes/profile"));
app.use(require("./routes/index"));

app.get("/discord", function(req, res) { res.redirect("https://discord.gg/6sExYntnc"); });

app.use(function(req, res) {
  res.status(404).send('<!DOCTYPE html><html><head><title>404 - Syntra</title><link rel="stylesheet" href="/css/style.css"></head><body><div id="wrap"><p class="muted" style="padding:40px">404 - Page not found. <a href="/">Return home</a></p></div></body></html>');
});

app.listen(PORT, function() {
  console.log("Syntra running on port " + PORT);
});
