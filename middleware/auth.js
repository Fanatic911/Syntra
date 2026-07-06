const session = require("../utils/session");

function requireLogin(req, res, next) {
  const user = session.getUserByToken(req.cookies[session.COOKIE_NAME]);
  if (!user) { res.clearCookie(session.COOKIE_NAME); return res.redirect("/Login"); }
  if (user.Banned) { res.clearCookie(session.COOKIE_NAME); return res.redirect("/Login?error=Account+banned"); }
  if (user.Timeout && new Date(user.Timeout) > new Date()) {
    return res.redirect("/Login?error=You+are+timed+out");
  }
  req.user = user;
  next();
}

function requireAdmin(req, res, next) {
  const user = session.getUserByToken(req.cookies[session.COOKIE_NAME]);
  if (!user || user.Grade !== "Admin") return res.status(403).redirect("/");
  if (user.Banned) { res.clearCookie(session.COOKIE_NAME); return res.redirect("/Login?error=Account+banned"); }
  req.user = user;
  next();
}

function optionalLogin(req, res, next) {
  const user = session.getUserByToken(req.cookies[session.COOKIE_NAME]);
  if (user && !user.Banned) req.user = user;
  next();
}

module.exports = { requireLogin, requireAdmin, optionalLogin };
