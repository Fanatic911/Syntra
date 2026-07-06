const express = require("express");
const router = express.Router();
const db = require("../utils/db");
const logger = require("../utils/logger");
const { requireAdmin } = require("../middleware/auth");
const { verifyPassword } = require("../utils/passwords");
const session = require("../utils/session");

function ok(res) { return res.json({ ok: true }); }
function err(res, msg) { return res.json({ ok: false, error: msg }); }

// User actions
router.post("/api/admin/ban", requireAdmin, (req, res) => {
  const s = db.getSettings();
  if (!s.banningActive) return err(res, "Banning is disabled.");
  const target = db.getUser(req.body.targetId);
  if (!target) return err(res, "User not found.");
  target.Banned = !target.Banned;
  db.saveUser(target);
  if (target.Banned) {
    session.revokeAllSessions(target); // log the user out everywhere immediately
    logger.logBan(target.Username, req.user.Username);
  } else {
    logger.logUnban(target.Username, req.user.Username);
  }
  res.json({ ok: true, banned: target.Banned });
});

router.post("/api/admin/timeout", requireAdmin, (req, res) => {
  const target = db.getUser(req.body.targetId);
  if (!target) return err(res, "User not found.");
  const mins = parseInt(req.body.minutes) || 60;
  if (mins <= 0) return err(res, "Invalid duration.");
  target.Timeout = new Date(Date.now() + mins * 60 * 1000).toISOString();
  db.saveUser(target);
  logger.logAdminAction(`TIMEOUT ${target.Username} ${mins}min`, req.user.Username);
  ok(res);
});

router.post("/api/admin/rename", requireAdmin, (req, res) => {
  const target = db.getUser(req.body.targetId);
  if (!target) return err(res, "User not found.");
  const n = (req.body.newUsername || "").trim();
  if (!n || n.length < 3 || n.length > 30 || !/^[a-zA-Z0-9_]+$/.test(n)) return err(res, "Invalid username.");
  if (db.getUserByUsername(n)) return err(res, "Username already taken.");
  const old = target.Username;
  target.Username = n;
  db.saveUser(target);
  logger.logRename(target.Id, old, n, req.user.Username);
  ok(res);
});

router.post("/api/admin/promote", requireAdmin, (req, res) => {
  const admin = req.user;
  const pw = req.body.password;
  if (!verifyPassword(pw, admin.Password)) return err(res, "Wrong password.");
  const target = db.getUser(req.body.targetId);
  if (!target) return err(res, "User not found.");
  const newGrade = target.Grade === "Admin" ? "User" : "Admin";
  target.Grade = newGrade;
  db.saveUser(target); // auto-moves folder
  logger.logAdminAction(`${newGrade === "Admin" ? "PROMOTE" : "DEMOTE"} ${target.Username}`, admin.Username);
  res.json({ ok: true, grade: newGrade });
});

router.post("/api/admin/deleteallposts", requireAdmin, (req, res) => {
  const target = db.getUser(req.body.targetId);
  if (!target) return err(res, "User not found.");
  const count = db.deleteAllPostsByUser(target.Id);
  logger.logDelete("ALL_POSTS_BY_" + target.Username, String(count) + " posts", req.user.Username);
  res.json({ ok: true, count });
});

router.post("/api/admin/deleteaccount", requireAdmin, (req, res) => {
  const target = db.getUser(req.body.targetId);
  if (!target) return err(res, "User not found.");
  session.revokeAllSessions(target);
  db.deleteUser(target.Id);
  logger.logDelete("ACCOUNT", target.Username, req.user.Username);
  ok(res);
});

router.post("/api/admin/resettoken", requireAdmin, (req, res) => {
  const target = db.getUser(req.body.targetId);
  if (!target) return err(res, "User not found.");
  session.revokeAllSessions(target);
  logger.logAdminAction("RESET_SESSIONS " + target.Username, req.user.Username);
  ok(res);
});

// Post actions
router.post("/api/admin/post/delete", requireAdmin, (req, res) => {
  const { thread, id } = req.body;
  const post = db.getPost(thread, id);
  if (!post) return err(res, "Post not found.");
  post.Deleted = true;
  db.savePost(thread, post);
  logger.logDelete("POST", id, req.user.Username);
  ok(res);
});

router.post("/api/admin/post/pin", requireAdmin, (req, res) => {
  const { thread, id } = req.body;
  const post = db.getPost(thread, id);
  if (!post) return err(res, "Post not found.");
  post.Pinned = !post.Pinned;
  db.savePost(thread, post);
  res.json({ ok: true, pinned: post.Pinned });
});

router.post("/api/admin/post/superpost", requireAdmin, (req, res) => {
  const { thread, id } = req.body;
  const post = db.getPost(thread, id);
  if (!post) return err(res, "Post not found.");
  post.Superpost = !post.Superpost;
  db.savePost(thread, post);
  res.json({ ok: true, superpost: post.Superpost });
});

// Comment actions
router.post("/api/admin/comment/delete", requireAdmin, (req, res) => {
  const { thread, postId, id } = req.body;
  const comment = db.getComment(thread, postId, id);
  if (!comment) return err(res, "Comment not found.");
  comment.Deleted = true;
  db.saveComment(thread, postId, comment);
  logger.logDelete("COMMENT", id, req.user.Username);
  ok(res);
});

// Thread actions
router.post("/api/admin/thread/pin", requireAdmin, (req, res) => {
  const { name, pinned } = req.body;
  const meta = db.getThreadMeta(name);
  meta.pinned = !meta.pinned;
  db.saveThreadMeta(name, meta);
  res.json({ ok: true, pinned: meta.pinned });
});

router.post("/api/admin/thread/lock", requireAdmin, (req, res) => {
  const { name } = req.body;
  const meta = db.getThreadMeta(name);
  meta.locked = !meta.locked;
  db.saveThreadMeta(name, meta);
  res.json({ ok: true, locked: meta.locked });
});

router.post("/api/admin/thread/delete", requireAdmin, (req, res) => {
  const { name } = req.body;
  db.deleteThread(name);
  logger.logAdminAction("DELETE_THREAD " + name, req.user.Username);
  ok(res);
});

// DB browser API
router.get("/api/admin/db/tree", requireAdmin, (req, res) => {
  const tree = db.getDbTree();
  res.json({ ok: true, tree });
});

router.get("/api/admin/db/file", requireAdmin, (req, res) => {
  const filePath = req.query.path;
  if (!filePath) return err(res, "No path.");
  const content = db.readDbFile(filePath);
  if (content === null) return err(res, "File not found or not allowed.");
  res.json({ ok: true, content });
});

module.exports = router;
