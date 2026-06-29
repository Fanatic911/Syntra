const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");
const DB = path.join(ROOT, "DataBase");
const USERS_DIR = path.join(ROOT, "Users");
const ADMIN_DIR = path.join(USERS_DIR, "Admin");
const DEFAULT_DIR = path.join(USERS_DIR, "Default");

fs.mkdirSync(ADMIN_DIR, { recursive: true });
fs.mkdirSync(DEFAULT_DIR, { recursive: true });

function findUserDir(id) {
  const a = path.join(ADMIN_DIR, String(id));
  if (fs.existsSync(path.join(a, "Data.json"))) return a;
  const d = path.join(DEFAULT_DIR, String(id));
  if (fs.existsSync(path.join(d, "Data.json"))) return d;
  return null;
}

function getUser(id) {
  const dir = findUserDir(id);
  if (!dir) return null;
  try { return JSON.parse(fs.readFileSync(path.join(dir, "Data.json")))[0]; } catch { return null; }
}

function getUserByUsername(username) {
  for (const base of [ADMIN_DIR, DEFAULT_DIR]) {
    if (!fs.existsSync(base)) continue;
    for (const id of fs.readdirSync(base)) {
      const p = path.join(base, id, "Data.json");
      if (!fs.existsSync(p)) continue;
      try {
        const u = JSON.parse(fs.readFileSync(p))[0];
        if (u.Username === username) return u;
      } catch {}
    }
  }
  return null;
}

function saveUser(user) {
  const targetBase = user.Grade === "Admin" ? ADMIN_DIR : DEFAULT_DIR;
  const otherBase = user.Grade === "Admin" ? DEFAULT_DIR : ADMIN_DIR;
  const targetDir = path.join(targetBase, String(user.Id));
  const otherDir = path.join(otherBase, String(user.Id));

  // Move folder if grade changed
  if (fs.existsSync(otherDir) && !fs.existsSync(targetDir)) {
    fs.mkdirSync(targetDir, { recursive: true });
    for (const f of fs.readdirSync(otherDir)) {
      fs.copyFileSync(path.join(otherDir, f), path.join(targetDir, f));
    }
    fs.rmSync(otherDir, { recursive: true, force: true });
  }

  fs.mkdirSync(targetDir, { recursive: true });
  fs.writeFileSync(path.join(targetDir, "Data.json"), JSON.stringify([user], null, 2));
}

function deleteUser(id) {
  const dir = findUserDir(id);
  if (dir) fs.rmSync(dir, { recursive: true, force: true });
}

function getAllUsers() {
  const users = [];
  for (const base of [ADMIN_DIR, DEFAULT_DIR]) {
    if (!fs.existsSync(base)) continue;
    for (const id of fs.readdirSync(base)) {
      const p = path.join(base, id, "Data.json");
      if (!fs.existsSync(p)) continue;
      try { users.push(JSON.parse(fs.readFileSync(p))[0]); } catch {}
    }
  }
  return users;
}

function getNextUserId() {
  const all = getAllUsers();
  if (!all.length) return 1;
  return Math.max(...all.map(u => Number(u.Id) || 0)) + 1;
}

function getUserPfpPath(id) {
  const dir = findUserDir(id);
  if (!dir) return null;
  const p = path.join(dir, "pfp.png");
  return fs.existsSync(p) ? p : null;
}

// Posts
function getPost(thread, postId) {
  const p = path.join(DB, "Thread", thread, "Posts", String(postId), "Data.json");
  if (!fs.existsSync(p)) return null;
  try { return JSON.parse(fs.readFileSync(p))[0]; } catch { return null; }
}

function savePost(thread, post) {
  const dir = path.join(DB, "Thread", thread, "Posts", String(post.Id));
  fs.mkdirSync(path.join(dir, "Assets"), { recursive: true });
  fs.mkdirSync(path.join(dir, "Comments"), { recursive: true });
  fs.writeFileSync(path.join(dir, "Data.json"), JSON.stringify([post], null, 2));
}

function getAllPosts(thread) {
  const dir = path.join(DB, "Thread", thread, "Posts");
  if (!fs.existsSync(dir)) return [];
  const posts = [];
  for (const id of fs.readdirSync(dir)) {
    const p = path.join(dir, id, "Data.json");
    if (!fs.existsSync(p)) continue;
    try {
      const post = JSON.parse(fs.readFileSync(p))[0];
      if (!post.Deleted) posts.push(post);
    } catch {}
  }
  return posts.sort((a, b) => {
    if (a.Superpost !== b.Superpost) return a.Superpost ? -1 : 1;
    if (a.Pinned !== b.Pinned) return a.Pinned ? -1 : 1;
    return Number(b.Id) - Number(a.Id);
  });
}

function getNextPostId(thread) {
  const dir = path.join(DB, "Thread", thread, "Posts");
  if (!fs.existsSync(dir)) return 1;
  const ids = fs.readdirSync(dir).map(Number).filter(n => !isNaN(n));
  return ids.length ? Math.max(...ids) + 1 : 1;
}

function deleteAllPostsByUser(userId) {
  const threads = getThreads();
  let count = 0;
  for (const t of threads) {
    const dir = path.join(DB, "Thread", t.name, "Posts");
    if (!fs.existsSync(dir)) continue;
    for (const id of fs.readdirSync(dir)) {
      const p = path.join(dir, id, "Data.json");
      if (!fs.existsSync(p)) continue;
      try {
        const post = JSON.parse(fs.readFileSync(p))[0];
        if (String(post.AuthorId) === String(userId) && !post.Deleted) {
          post.Deleted = true;
          fs.writeFileSync(p, JSON.stringify([post], null, 2));
          count++;
        }
      } catch {}
    }
  }
  return count;
}

// Comments
function getComment(thread, postId, commentId) {
  const p = path.join(DB, "Thread", thread, "Posts", String(postId), "Comments", `${commentId}.json`);
  if (!fs.existsSync(p)) return null;
  try { return JSON.parse(fs.readFileSync(p)); } catch { return null; }
}

function saveComment(thread, postId, comment) {
  const dir = path.join(DB, "Thread", thread, "Posts", String(postId), "Comments");
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, `${comment.Id}.json`), JSON.stringify(comment, null, 2));
}

function getAllComments(thread, postId) {
  const dir = path.join(DB, "Thread", thread, "Posts", String(postId), "Comments");
  if (!fs.existsSync(dir)) return [];
  const comments = [];
  for (const f of fs.readdirSync(dir).filter(f => f.endsWith(".json"))) {
    try {
      const c = JSON.parse(fs.readFileSync(path.join(dir, f)));
      if (!c.Deleted) comments.push(c);
    } catch {}
  }
  return comments.sort((a, b) => a.Id - b.Id);
}

function getNextCommentId(thread, postId) {
  const dir = path.join(DB, "Thread", thread, "Posts", String(postId), "Comments");
  if (!fs.existsSync(dir)) return 1;
  const ids = fs.readdirSync(dir).filter(f => f.endsWith(".json")).map(f => Number(f.replace(".json", ""))).filter(n => !isNaN(n));
  return ids.length ? Math.max(...ids) + 1 : 1;
}

// Threads
function getThreadMeta(name) {
  const p = path.join(DB, "Thread", name, "meta.json");
  if (!fs.existsSync(p)) return { name, locked: false, pinned: false, category: "Community" };
  try {
    const m = JSON.parse(fs.readFileSync(p));
    if (!m.category) m.category = "Community";
    return m;
  } catch { return { name, locked: false, pinned: false, category: "Community" }; }
}

function saveThreadMeta(name, meta) {
  const dir = path.join(DB, "Thread", name);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, "meta.json"), JSON.stringify(meta, null, 2));
}

function getThreads() {
  const dir = path.join(DB, "Thread");
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir)
    .filter(f => fs.statSync(path.join(dir, f)).isDirectory())
    .map(n => getThreadMeta(n))
    .sort((a, b) => {
      if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
      return a.name.localeCompare(b.name);
    });
}

function isThreadLockedForUsers(meta) {
  if (!meta) return false;
  return !!meta.locked || meta.category === "Important";
}

function createThread(name, options = {}) {
  const dir = path.join(DB, "Thread", name, "Posts");
  fs.mkdirSync(dir, { recursive: true });
  const category = options.category || "Community";
  saveThreadMeta(name, {
    name,
    category,
    locked: category === "Important" ? true : !!options.locked,
    pinned: !!options.pinned,
  });
}

function deleteThread(name) {
  const dir = path.join(DB, "Thread", name);
  if (fs.existsSync(dir)) fs.rmSync(dir, { recursive: true, force: true });
}

function getCategories() {
  const s = getSettings();
  if (!Array.isArray(s.categories) || !s.categories.length) {
    s.categories = ["Important", "News", "Community"];
    saveSettings(s);
  }
  return s.categories;
}

function createCategory(name) {
  const s = getSettings();
  if (!Array.isArray(s.categories)) s.categories = ["Important", "News", "Community"];
  if (!s.categories.includes(name)) { s.categories.push(name); saveSettings(s); }
  return s.categories;
}

function deleteCategory(name) {
  const s = getSettings();
  s.categories = (s.categories || []).filter(c => c !== name);
  saveSettings(s);
}

function getThreadsByCategory() {
  const cats = getCategories();
  const threads = getThreads();
  const grouped = {};
  cats.forEach(c => { grouped[c] = []; });
  threads.forEach(t => {
    if (!grouped[t.category]) grouped[t.category] = [];
    grouped[t.category].push(t);
  });
  return { grouped, cats };
}

// Settings
function getSettings() {
  const p = path.join(ROOT, "settings.json");
  const defaults = {
    siteActive: true, signupActive: true, captchaActive: true,
    postingActive: true, commentingActive: true, likingActive: true,
    deletingActive: true, banningActive: true,
    blockedCountries: [], categories: ["Important", "News", "Community"],
    siteName: "Syntra", siteDescription: "A space of freedom, without oppression.",
    mainAdminId: 1
  };
  if (!fs.existsSync(p)) return defaults;
  try { return { ...defaults, ...JSON.parse(fs.readFileSync(p)) }; } catch { return defaults; }
}

function saveSettings(cfg) {
  fs.writeFileSync(path.join(ROOT, "settings.json"), JSON.stringify(cfg, null, 2));
}

function getDefaultPfp() {
  return path.join(ROOT, "public", "img", "DefaultPicture.png");
}

function getUpdates() {
  const p = path.join(ROOT, "updates.json");
  if (!fs.existsSync(p)) return [];
  try { return JSON.parse(fs.readFileSync(p)); } catch { return []; }
}

function addUpdate(version, description, author) {
  const updates = getUpdates();
  updates.unshift({ version, description, author, date: new Date().toISOString() });
  fs.writeFileSync(path.join(ROOT, "updates.json"), JSON.stringify(updates, null, 2));
}

// DB browser helpers
function getDbTree() {
  function walk(dir, depth = 0) {
    if (depth > 4 || !fs.existsSync(dir)) return [];
    const entries = [];
    for (const name of fs.readdirSync(dir)) {
      const full = path.join(dir, name);
      const stat = fs.statSync(full);
      if (stat.isDirectory()) {
        entries.push({ type: "dir", name, path: full, children: walk(full, depth + 1) });
      } else {
        entries.push({ type: "file", name, path: full, size: stat.size });
      }
    }
    return entries;
  }
  return {
    users: { Admin: walk(ADMIN_DIR), Default: walk(DEFAULT_DIR) },
    threads: walk(path.join(DB, "Thread"))
  };
}

function readDbFile(filePath) {
  const allowed = [ADMIN_DIR, DEFAULT_DIR, DB];
  const norm = path.normalize(filePath);
  if (!allowed.some(a => norm.startsWith(path.normalize(a)))) return null;
  if (!fs.existsSync(norm)) return null;
  try { return fs.readFileSync(norm, "utf8"); } catch { return null; }
}

module.exports = {
  getUser, getUserByUsername, saveUser, deleteUser, getAllUsers, getNextUserId,
  getUserPfpPath, findUserDir,
  getPost, savePost, getAllPosts, getNextPostId, deleteAllPostsByUser,
  getComment, saveComment, getAllComments, getNextCommentId,
  getThreads, createThread, deleteThread, getThreadMeta, saveThreadMeta,
  isThreadLockedForUsers, getCategories, createCategory, deleteCategory, getThreadsByCategory,
  getSettings, saveSettings, getDefaultPfp,
  getUpdates, addUpdate,
  getDbTree, readDbFile,
  DB, USERS_DIR, ADMIN_DIR, DEFAULT_DIR, ROOT
};
