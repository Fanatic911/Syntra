const express = require("express");
const router = express.Router();
const db = require("../utils/db");
const { page, esc } = require("../utils/html");
const { optionalLogin } = require("../middleware/auth");

router.get("/", optionalLogin, (req, res) => {
  const settings = db.getSettings();
  const user = req.user || null;
  const { grouped, cats } = db.getThreadsByCategory();

  let body = "";
  for (const cat of cats) {
    const threads = grouped[cat] || [];
    if (!threads.length) continue;
    body += `<div class="cat-section"><div class="cat-title">${esc(cat)}</div><table class="thread-table">
      <thead><tr><th>Thread</th><th>Posts</th><th>Status</th></tr></thead><tbody>`;
    for (const t of threads) {
      const count = db.getAllPosts(t.name).length;
      const locked = db.isThreadLockedForUsers(t);
      body += `<tr>
        <td><a href="/thread/${encodeURIComponent(t.name)}" class="thread-link">${esc(t.name)}</a>
          ${t.pinned ? '<span class="badge">Pinned</span>' : ""}</td>
        <td>${count}</td>
        <td>${locked ? '<span class="badge badge-lock">Read-only</span>' : '<span class="badge badge-open">Open</span>'}</td>
      </tr>`;
    }
    body += "</tbody></table></div>";
  }
  if (!body) body = "<p class='muted'>No threads yet.</p>";
  res.send(page(settings.siteName || "Syntra", body, user, settings));
});

module.exports = router;
