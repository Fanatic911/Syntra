const express = require("express");
const router = express.Router();
const db = require("../utils/db");
const logger = require("../utils/logger");
const { requireLogin } = require("../middleware/auth");
const { makeMiddleware } = require("../utils/rateLimit");

const likeLim = makeMiddleware(30, 60 * 1000, r => "like:" + (r.cookies.sid || r.ip));

router.post("/api/like", requireLogin, likeLim, (req, res) => {
  const settings = db.getSettings();
  if (!settings.likingActive) return res.json({ error: "Liking is disabled." });
  const { type, id, thread, postId } = req.body;
  const user = req.user;

  if (type === "post") {
    const post = db.getPost(thread, id);
    if (!post) return res.json({ error: "Post not found." });
    if (!Array.isArray(post.Likes)) post.Likes = [];
    const idx = post.Likes.indexOf(user.Id);
    const liked = idx === -1;
    if (liked) post.Likes.push(user.Id);
    else post.Likes.splice(idx, 1);
    db.savePost(thread, post);
    return res.json({ ok: true, liked, likes: post.Likes.length });
  }
  res.json({ error: "Invalid type." });
});

router.get("/api/user/:id", (req, res) => {
  const user = db.getUser(req.params.id);
  if (!user) return res.json({ error: "Not found" });
  const timedOut = user.Timeout && new Date(user.Timeout) > new Date();
  // NOTE: internal storage path intentionally NOT exposed here (was a
  // pre-v1.2 info-disclosure bug: "folder": "Users/Admin/<id>").
  res.json({
    id: user.Id, username: user.Username, grade: user.Grade,
    bio: user.Bio || "", links: user.Links || [],
    banned: !!user.Banned, timedOut: !!timedOut,
    joinedAt: user.JoinedAt
  });
});

module.exports = router;
