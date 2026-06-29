const express = require("express");
const router = express.Router();
const path = require("path");
const fs = require("fs");
const db = require("../utils/db");

router.get("/pfp/:id", (req, res) => {
  const p = db.getUserPfpPath(req.params.id);
  if (p && fs.existsSync(p)) return res.sendFile(p);
  const def = db.getDefaultPfp();
  if (fs.existsSync(def)) return res.sendFile(def);
  res.status(404).end();
});

router.get("/post-asset/:thread/:postId/:file", (req, res) => {
  const fp = path.join(db.DB, "Thread", req.params.thread, "Posts", req.params.postId, "Assets", req.params.file);
  if (!fs.existsSync(fp)) return res.status(404).end();
  res.sendFile(fp);
});

module.exports = router;
