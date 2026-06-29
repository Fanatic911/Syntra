const db = require("../utils/db");

function requireLogin(req, res, next) {
  const user = db.getUser(req.cookies.userId);
  if (!user) { res.clearCookie("userId"); return res.redirect("/Login"); }
  if (user.Banned) { res.clearCookie("userId"); return res.redirect("/Login?error=Account+banned"); }
  if (user.Timeout && new Date(user.Timeout) > new Date()) {
    return res.redirect("/Login?error=You+are+timed+out");
  }
  req.user = user;
  next();
}

function requireAdmin(req, res, next) {
  const user = db.getUser(req.cookies.userId);
  if (!user || user.Grade !== "Admin") return res.status(403).redirect("/");
  if (user.Banned) { res.clearCookie("userId"); return res.redirect("/Login?error=Account+banned"); }
  req.user = user;
  next();
}

function optionalLogin(req, res, next) {
  const user = db.getUser(req.cookies.userId);
  if (user && !user.Banned) req.user = user;
  next();
}

module.exports = { requireLogin, requireAdmin, optionalLogin };
