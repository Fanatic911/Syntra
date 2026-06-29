const express = require("express");
const router = express.Router();
const db = require("../utils/db");
const { page, esc } = require("../utils/html");
const { optionalLogin } = require("../middleware/auth");

router.get("/update", optionalLogin, (req, res) => {
  const settings = db.getSettings();
  const updates = db.getUpdates();
  const body = updates.length
    ? updates.map(u => `<div class="card"><div class="card-head"><strong>${esc(u.version)}</strong><span class="muted">${new Date(u.date).toLocaleDateString()}</span></div><pre class="update-body">${esc(u.description)}</pre></div>`).join("")
    : "<p class='muted'>No updates yet.</p>";
  res.send(page("Changelog", body, req.user || null, settings));
});

module.exports = router;
