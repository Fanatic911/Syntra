const express = require("express");
const router = express.Router();
const multer = require("multer");
const path = require("path");
const fs = require("fs");
const db = require("../utils/db");
const { page, esc } = require("../utils/html");
const logger = require("../utils/logger");
const { optionalLogin } = require("../middleware/auth");

router.get("/users/:id/profile", optionalLogin, (req, res) => {
  const settings = db.getSettings();
  const viewer = req.user || null;
  const target = db.getUser(req.params.id);
  if (!target) return res.status(404).send(page("Not Found", "<p>User not found.</p>", viewer, settings));

  const isOwn = viewer && String(viewer.Id) === String(target.Id);
  const isAdmin = viewer && viewer.Grade === "Admin";
  const timedOut = target.Timeout && new Date(target.Timeout) > new Date();

  const linksHtml = (target.Links || []).map(l => {
    try { const d = new URL(l).hostname.replace("www.",""); return `<a href="${esc(l)}" target="_blank" rel="noopener" class="profile-link">${esc(d)}</a>`; }
    catch { return ""; }
  }).filter(Boolean).join(" ");

  const adminActions = isAdmin && !isOwn ? `
    <div class="card" style="margin-top:20px">
      <div class="card-head"><strong>Admin Actions</strong></div>
      <div class="admin-actions">
        <button class="btn-sm btn-danger" onclick="adminAction('ban','${target.Id}','${esc(target.Username)}')">
          ${target.Banned ? "Unban" : "Ban"} User</button>
        <button class="btn-sm" onclick="adminAction('timeout','${target.Id}','${esc(target.Username)}')">Timeout</button>
        <button class="btn-sm" onclick="adminAction('rename','${target.Id}','${esc(target.Username)}')">Rename</button>
        <button class="btn-sm" onclick="adminAction('promote','${target.Id}','${esc(target.Username)}')">
          ${target.Grade === "Admin" ? "Demote to User" : "Promote to Admin"}</button>
        <button class="btn-sm btn-danger" onclick="adminAction('deleteallposts','${target.Id}','${esc(target.Username)}')">Delete All Posts</button>
        <button class="btn-sm btn-danger" onclick="adminAction('deleteaccount','${target.Id}','${esc(target.Username)}')">Delete Account</button>
        <button class="btn-sm" onclick="adminAction('resettoken','${target.Id}','${esc(target.Username)}')">Reset Sessions</button>
      </div>
    </div>` : "";

  const body = `<div class="profile-page">
    <div class="profile-card">
      <img src="/pfp/${target.Id}" class="profile-pfp" alt="">
      <div class="profile-info">
        <h2>${esc(target.Username)} ${target.Grade==="Admin"?'<span class="badge-admin">Admin</span>':""}</h2>
        ${target.Banned ? '<span class="badge badge-danger">Banned</span>' : ""}
        ${timedOut ? '<span class="badge badge-warn">Timed Out</span>' : ""}
        <p class="muted" style="margin-top:4px">Member since ${new Date(target.JoinedAt).toLocaleDateString()}</p>
        ${target.Bio ? `<p class="profile-bio">${esc(target.Bio)}</p>` : ""}
        ${linksHtml ? `<div class="profile-links">${linksHtml}</div>` : ""}
        ${isOwn ? '<a href="/dashboard" class="btn-pri" style="margin-top:12px;display:inline-block">Edit Profile</a>' : ""}
      </div>
    </div>
    ${adminActions}
  </div>`;
  res.send(page(target.Username, body, viewer, settings));
});

module.exports = router;
