const db = require("./db");

function esc(s) {
  return String(s || "").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
}

function header(user, settings) {
  const s = settings || db.getSettings();
  const siteName = esc(s.siteName || "Syntra");
  const isAdmin = user && user.Grade === "Admin";
  const nav = [
    ["/" , "Forum"],
    ["/Rules", "Rules"],
    ["/Legal", "Legal"],
    ["/Privacy", "Privacy"],
    ["/FAQ", "FAQ"],
    ["/update", "Updates"],
    ["/discord", "Discord"],
  ];
  const navHtml = nav.map(([href, label]) =>
    `<a href="${href}"${href==="/discord"?' target="_blank"':""}>${label}</a>`
  ).join("") + (isAdmin ? `<a href="/admin" class="nav-admin">Admin Panel</a>` : "");

  const right = user
    ? `<span class="hdr-user"><a href="/users/${user.Id}/profile">${esc(user.Username)}</a>${isAdmin?'<span class="badge-admin">Admin</span>':""}<a href="/Logout" class="btn-sm">Logout</a></span>`
    : `<a href="/Login" class="btn-sm">Login</a> <a href="/SignUp" class="btn-sm btn-pri">Sign Up</a>`;

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${siteName}</title>
<link rel="stylesheet" href="/css/style.css">
</head>
<body>
<div id="hdr">
  <div class="hdr-inner">
    <a href="/" class="hdr-logo">${siteName}</a>
    <nav>${navHtml}</nav>
    <div class="hdr-right">${right}</div>
  </div>
</div>
<div id="wrap">`;
}

function footer() {
  return `</div><script src="/js/main.js"></script></body></html>`;
}

function page(title, body, user, settings) {
  return header(user, settings) + `<div class="page-head"><h1>${esc(title)}</h1></div><div class="content">${body}</div>` + footer();
}

module.exports = { header, footer, page, esc };
