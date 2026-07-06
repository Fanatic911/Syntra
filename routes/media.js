const express = require("express");
const router = express.Router();
const path = require("path");
const fs = require("fs");
const db = require("../utils/db");

router.get("/pfp/:id", (req, res) => {
  const p = db.getUserPfpPath(req.params.id); // already validated (numeric id only)
  if (p && fs.existsSync(p)) return res.sendFile(p);
  const def = db.getDefaultPfp();
  if (fs.existsSync(def)) return res.sendFile(def);
  res.status(404).end();
});

router.get("/post-asset/:thread/:postId/:file", (req, res) => {
  const postDir = db.postDir(req.params.thread, req.params.postId);
  if (!postDir) return res.status(400).end();

  // req.params.file is decoded by Express, so a value like "%2e%2e%2f" can
  // arrive containing "/" or "..". path.basename() strips any directory
  // components, and safeJoin() double-checks the final path never escapes
  // the Assets folder.
  const safeFile = path.basename(req.params.file);
  const fp = db.safeJoin(path.join(postDir, "Assets"), safeFile);
  if (!fp || !fs.existsSync(fp)) return res.status(404).end();
  res.sendFile(fp);
});

module.exports = router;
