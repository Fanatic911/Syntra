const express = require("express");
const router = express.Router();
const multer = require("multer");
const path = require("path");
const fs = require("fs");
const db = require("../utils/db");
const { page, esc } = require("../utils/html");
const logger = require("../utils/logger");
const { requireLogin, optionalLogin } = require("../middleware/auth");
const { makeMiddleware } = require("../utils/rateLimit");

const postLim = makeMiddleware(10, 60 * 1000, r => "post:" + (r.cookies.sid || r.ip));
const commentLim = makeMiddleware(20, 60 * 1000, r => "cmt:" + (r.cookies.sid || r.ip));

// Only real image/video/audio-free static assets are accepted — never HTML,
// SVG (can carry <script>), or other executable/markup content, which
// could otherwise be uploaded and later served back as stored XSS.
const ALLOWED_ASSET_TYPES = new Set(["image/png", "image/jpeg", "image/gif", "image/webp"]);

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const tmp = path.join(db.DB, "_tmp");
    fs.mkdirSync(tmp, { recursive: true });
    cb(null, tmp);
  },
  filename: (req, file, cb) => cb(null, Date.now() + "-" + file.originalname.replace(/[^a-zA-Z0-9._-]/g, "_"))
});
const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (req, file, cb) => cb(null, ALLOWED_ASSET_TYPES.has(file.mimetype))
});

function renderComment(c, thread, postId, isAdmin) {
  const author = c.AuthorId ? db.getUser(c.AuthorId) : null;
  const name = author ? author.Username : (c.Author || "Unknown");
  const aid = author ? author.Id : "";
  const isAdminAuthor = author && author.Grade === "Admin";
  const menu = isAdmin ? `<button class="dot-menu" data-type="comment" data-id="${c.Id}" data-thread="${esc(thread)}" data-post="${postId}" data-by="${aid}" data-byname="${esc(name)}" title="Actions">&#8942;</button>` : "";
  return `<div class="comment" id="c-${c.Id}">
    <div class="comment-meta">
      <a href="/users/${aid}/profile" class="ulink${isAdminAuthor?" ulink-admin":""}" data-uid="${aid}">${esc(name)}</a>
      ${isAdminAuthor?'<span class="badge-admin">Admin</span>':""}
      <span class="muted">${new Date(c.CreatedAt).toLocaleString()}</span>
      ${menu}
    </div>
    <div class="comment-body">${esc(c.Content)}</div>
  </div>`;
}

function renderPost(post, thread, user) {
  const author = post.AuthorId ? db.getUser(post.AuthorId) : null;
  const name = author ? author.Username : (post.Author || "Unknown");
  const aid = author ? author.Id : "";
  const isAdminAuthor = author && author.Grade === "Admin";
  const isAdmin = user && user.Grade === "Admin";
  const comments = db.getAllComments(thread, post.Id);
  const settings = db.getSettings();
  const meta = db.getThreadMeta(thread);
  const locked = db.isThreadLockedForUsers(meta);
  const canPost = user && (!locked || isAdmin);

  const likedByUser = user && Array.isArray(post.Likes) && post.Likes.includes(user.Id);
  const likeCount = Array.isArray(post.Likes) ? post.Likes.length : 0;
  const likeBtn = user && settings.likingActive
    ? `<button class="like-btn${likedByUser?" liked":""}" data-type="post" data-id="${post.Id}" data-thread="${esc(thread)}">${likedByUser?"Unlike":"Like"} (${likeCount})</button>`
    : `<span class="muted">Likes: ${likeCount}</span>`;

  const postMenu = isAdmin
    ? `<button class="dot-menu" data-type="post" data-id="${post.Id}" data-thread="${esc(thread)}" data-by="${aid}" data-byname="${esc(name)}" title="Actions">&#8942;</button>`
    : "";

  const commentHtml = comments.map(c => renderComment(c, thread, post.Id, isAdmin)).join("");
  const commentForm = canPost && settings.commentingActive
    ? `<form class="comment-form" method="POST" action="/thread/${encodeURIComponent(thread)}/post/${post.Id}/comment">
        <textarea name="content" placeholder="Write a comment..." required maxlength="2000"></textarea>
        <button type="submit" class="btn-sm btn-pri">Post Comment</button>
      </form>` : "";

  const flags = [
    post.Superpost ? '<span class="badge badge-super">Superpost</span>' : "",
    post.Pinned ? '<span class="badge">Pinned</span>' : "",
  ].filter(Boolean).join(" ");

  return `<div class="post-card${post.Superpost?" post-super":""}" id="post-${post.Id}">
    <div class="post-header">
      <div class="post-meta">
        <a href="/users/${aid}/profile" class="ulink${isAdminAuthor?" ulink-admin":""}" data-uid="${aid}">${esc(name)}</a>
        ${isAdminAuthor?'<span class="badge-admin">Admin</span>':""}
        <span class="muted">${new Date(post.CreatedAt).toLocaleString()}</span>
        ${flags}
      </div>
      ${postMenu}
    </div>
    <h3 class="post-title">${esc(post.Title)}</h3>
    <div class="post-body">${esc(post.Content)}</div>
    <div class="post-footer">${likeBtn}</div>
    ${comments.length || commentForm ? `<div class="comment-section">${commentHtml}${commentForm}</div>` : ""}
  </div>`;
}

router.get("/thread/:thread", optionalLogin, (req, res) => {
  const settings = db.getSettings();
  const user = req.user || null;
  const thread = req.params.thread;
  const tDir = db.threadDir(thread);

  if (!tDir || !fs.existsSync(tDir)) {
    return res.status(404).send(page("Not Found", "<p>Thread not found.</p>", user, settings));
  }
  const meta = db.getThreadMeta(thread);
  const posts = db.getAllPosts(thread);
  const locked = db.isThreadLockedForUsers(meta);
  const canPost = user && (!locked || (user && user.Grade === "Admin"));

  const postsHtml = posts.length
    ? posts.map(p => renderPost(p, thread, user)).join("")
    : "<p class='muted'>No posts yet. Be the first to post.</p>";

  const postForm = canPost && settings.postingActive
    ? `<div class="new-post-box">
        <h3>New Post</h3>
        <form method="POST" action="/thread/${encodeURIComponent(thread)}/post" enctype="multipart/form-data">
          <input type="text" name="title" placeholder="Title" required maxlength="200">
          <textarea name="content" placeholder="Content..." required maxlength="10000"></textarea>
          <button type="submit" class="btn-pri">Submit Post</button>
        </form>
      </div>`
    : !user ? `<p class="muted"><a href="/Login">Login</a> to participate.</p>`
    : `<p class="muted">This thread is read-only.</p>`;

  const body = `<div class="thread-hdr">
    <h2>${esc(thread)}</h2>
    <div class="thread-badges">
      <span class="badge">${esc(meta.category)}</span>
      ${meta.pinned?'<span class="badge">Pinned</span>':""}
      ${locked?'<span class="badge badge-lock">Read-only</span>':""}
    </div>
  </div>
  ${postsHtml}
  ${postForm}`;

  res.send(page(thread, body, user, settings));
});

router.post("/thread/:thread/post", requireLogin, postLim, upload.array("files", 5), (req, res) => {
  const settings = db.getSettings();
  const user = req.user;
  const thread = req.params.thread;
  if (!settings.postingActive && user.Grade !== "Admin") return res.redirect("/thread/" + encodeURIComponent(thread));
  const meta = db.getThreadMeta(thread);
  if (db.isThreadLockedForUsers(meta) && user.Grade !== "Admin") return res.redirect("/thread/" + encodeURIComponent(thread));
  const { title, content } = req.body;
  if (!title || !content) return res.redirect("/thread/" + encodeURIComponent(thread));

  const id = db.getNextPostId(thread);
  const post = {
    Id: id, Thread: thread, Title: title.trim(), Content: content.trim(),
    Author: user.Username, AuthorId: user.Id,
    CreatedAt: new Date().toISOString(), Likes: [],
    Pinned: false, Superpost: false, Deleted: false
  };
  db.savePost(thread, post);

  if (req.files && req.files.length) {
    const postDir = db.postDir(thread, id);
    if (postDir) {
      const assetsDir = path.join(postDir, "Assets");
      for (const f of req.files) {
        const safeName = path.basename(f.originalname).replace(/[^a-zA-Z0-9._-]/g, "_");
        try { fs.renameSync(f.path, path.join(assetsDir, safeName)); } catch {}
      }
    }
  }
  logger.logPostCreate(id, thread, user.Username);
  res.redirect("/thread/" + encodeURIComponent(thread) + "#post-" + id);
});

router.post("/thread/:thread/post/:postId/comment", requireLogin, commentLim, (req, res) => {
  const settings = db.getSettings();
  const user = req.user;
  const { thread, postId } = req.params;
  const redir = "/thread/" + encodeURIComponent(thread);
  if (!settings.commentingActive && user.Grade !== "Admin") return res.redirect(redir);
  const meta = db.getThreadMeta(thread);
  if (db.isThreadLockedForUsers(meta) && user.Grade !== "Admin") return res.redirect(redir);
  const post = db.getPost(thread, postId);
  if (!post) return res.redirect(redir);
  const { content } = req.body;
  if (!content || !content.trim()) return res.redirect(redir);

  const id = db.getNextCommentId(thread, postId);
  const comment = {
    Id: id, PostId: Number(postId), Thread: thread,
    Content: content.trim(), Author: user.Username, AuthorId: user.Id,
    CreatedAt: new Date().toISOString(), Likes: [], Deleted: false
  };
  db.saveComment(thread, postId, comment);
  logger.logCommentCreate(id, postId, user.Username);
  res.redirect(redir + "#post-" + postId);
});

module.exports = router;
