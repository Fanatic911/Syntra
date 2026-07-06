(function () {
  "use strict";

  /* ===== Context menu ===== */
  var menu = null;
  function closeMenu() {
    if (menu) { document.body.removeChild(menu); menu = null; }
  }
  document.addEventListener("click", closeMenu);
  document.addEventListener("keydown", function(e) { if (e.key === "Escape") closeMenu(); });

  function showMenu(x, y, items) {
    closeMenu();
    menu = document.createElement("div");
    menu.id = "ctx-menu";
    items.forEach(function(item) {
      var el = document.createElement("div");
      if (item.sep) { el.className = "ctx-item ctx-sep"; }
      else {
        el.className = "ctx-item" + (item.danger ? " ctx-danger" : "") + (item.hl ? " ctx-highlight" : "");
        el.textContent = item.label;
        el.addEventListener("click", function(e) { e.stopPropagation(); closeMenu(); item.fn(); });
      }
      menu.appendChild(el);
    });
    document.body.appendChild(menu);
    var w = menu.offsetWidth, h = menu.offsetHeight;
    var lx = Math.min(x, window.innerWidth - w - 4);
    var ly = Math.min(y, window.innerHeight - h - 4);
    menu.style.left = Math.max(2, lx) + "px";
    menu.style.top = Math.max(2, ly) + "px";
  }

  /* ===== API helpers ===== */
  function apiPost(url, data, cb) {
    fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data)
    }).then(function(r) { return r.json(); })
      .then(function(d) {
        if (d.ok) { if (cb) cb(d); else location.reload(); }
        else alert(d.error || "Error");
      })
      .catch(function() { alert("Request failed."); });
  }

  /* ===== Admin user actions ===== */
  window.adminAction = function(action, targetId, username) {
    if (action === "ban") {
      if (!confirm("Ban/Unban user: " + username + "?")) return;
      apiPost("/api/admin/ban", { targetId: targetId }, function() { location.reload(); });
    } else if (action === "timeout") {
      var mins = prompt("Timeout " + username + " for how many minutes?");
      if (!mins || isNaN(parseInt(mins)) || parseInt(mins) <= 0) return;
      apiPost("/api/admin/timeout", { targetId: targetId, minutes: parseInt(mins) }, function() {
        alert("User timed out."); location.reload();
      });
    } else if (action === "rename") {
      var n = prompt("New username for " + username + ":");
      if (!n || !n.trim()) return;
      apiPost("/api/admin/rename", { targetId: targetId, newUsername: n.trim() }, function() { location.reload(); });
    } else if (action === "promote") {
      var pw = prompt("Enter YOUR admin password to confirm:");
      if (!pw) return;
      apiPost("/api/admin/promote", { targetId: targetId, password: pw }, function(d) {
        alert("User is now: " + d.grade); location.reload();
      });
    } else if (action === "deleteallposts") {
      if (!confirm("Delete ALL posts by " + username + "? This cannot be undone.")) return;
      apiPost("/api/admin/deleteallposts", { targetId: targetId }, function(d) {
        alert("Deleted " + d.count + " posts."); location.reload();
      });
    } else if (action === "deleteaccount") {
      if (!confirm("PERMANENTLY delete account: " + username + "? This cannot be undone.")) return;
      if (!confirm("Second confirmation: delete " + username + " forever?")) return;
      apiPost("/api/admin/deleteaccount", { targetId: targetId }, function() {
        alert("Account deleted."); location.reload();
      });
    } else if (action === "resettoken") {
      if (!confirm("Force reset all sessions for " + username + "? They will be logged out everywhere.")) return;
      apiPost("/api/admin/resettoken", { targetId: targetId }, function() {
        alert("Sessions reset for " + username + "."); location.reload();
      });
    }
  };

  /* ===== Thread actions ===== */
  window.threadAction = function(action, name, current) {
    if (action === "delete") {
      if (!confirm("Delete thread '" + name + "' and all its posts?")) return;
      apiPost("/api/admin/thread/delete", { name: name }, function() { location.reload(); });
    } else if (action === "pin") {
      apiPost("/api/admin/thread/pin", { name: name, pinned: current }, function() { location.reload(); });
    } else if (action === "lock") {
      apiPost("/api/admin/thread/lock", { name: name }, function() { location.reload(); });
    }
  };

  /* ===== Dot menu on posts/comments ===== */
  document.addEventListener("click", function(e) {
    var btn = e.target.closest(".dot-menu");
    if (!btn) return;
    e.preventDefault(); e.stopPropagation();
    var type = btn.dataset.type;
    var id = btn.dataset.id;
    var thread = btn.dataset.thread;
    var post = btn.dataset.post;
    var by = btn.dataset.by;
    var byname = btn.dataset.byname;
    var rect = btn.getBoundingClientRect();

    var items = [];
    if (type === "post") {
      items.push({ label: "Pin / Unpin", fn: function() { apiPost("/api/admin/post/pin", { thread: thread, id: id }, function() { location.reload(); }); }});
      items.push({ label: "Toggle Superpost", hl: true, fn: function() { apiPost("/api/admin/post/superpost", { thread: thread, id: id }, function() { location.reload(); }); }});
      items.push({ sep: true });
      items.push({ label: "Delete Post", danger: true, fn: function() {
        if (!confirm("Delete this post?")) return;
        apiPost("/api/admin/post/delete", { thread: thread, id: id }, function() { location.reload(); });
      }});
      if (by) {
        items.push({ sep: true });
        items.push({ label: "View Profile", fn: function() { window.location.href = "/users/" + by + "/profile"; }});
        items.push({ label: "Ban/Unban Author", danger: true, fn: function() {
          if (!confirm("Ban/Unban " + byname + "?")) return;
          apiPost("/api/admin/ban", { targetId: by }, function() { alert("Done."); });
        }});
        items.push({ label: "Timeout Author", fn: function() {
          var m = prompt("Timeout " + byname + " for how many minutes?");
          if (!m || isNaN(parseInt(m))) return;
          apiPost("/api/admin/timeout", { targetId: by, minutes: parseInt(m) }, function() { alert("Timed out."); });
        }});
        items.push({ label: "Rename Author", fn: function() {
          var n = prompt("New username for " + byname + ":");
          if (!n) return;
          apiPost("/api/admin/rename", { targetId: by, newUsername: n }, function() { location.reload(); });
        }});
        items.push({ label: "Delete All Posts by Author", danger: true, fn: function() {
          if (!confirm("Delete all posts by " + byname + "?")) return;
          apiPost("/api/admin/deleteallposts", { targetId: by }, function(d) { alert("Deleted " + d.count + " posts."); location.reload(); });
        }});
        items.push({ label: "Force Reset Token", fn: function() {
          if (!confirm("Force reset all sessions for " + byname + "?")) return;
          apiPost("/api/admin/resettoken", { targetId: by }, function() { alert("Sessions reset."); });
        }});
      }
    } else if (type === "comment") {
      items.push({ label: "Delete Comment", danger: true, fn: function() {
        if (!confirm("Delete this comment?")) return;
        apiPost("/api/admin/comment/delete", { thread: thread, postId: post, id: id }, function() { location.reload(); });
      }});
      if (by) {
        items.push({ sep: true });
        items.push({ label: "View Profile", fn: function() { window.location.href = "/users/" + by + "/profile"; }});
        items.push({ label: "Ban/Unban Author", danger: true, fn: function() {
          if (!confirm("Ban/Unban " + byname + "?")) return;
          apiPost("/api/admin/ban", { targetId: by }, function() { alert("Done."); });
        }});
        items.push({ label: "Timeout Author", fn: function() {
          var m = prompt("Timeout " + byname + " for how many minutes?");
          if (!m || isNaN(parseInt(m))) return;
          apiPost("/api/admin/timeout", { targetId: by, minutes: parseInt(m) }, function() { alert("Timed out."); });
        }});
        items.push({ label: "Force Reset Token", fn: function() {
          if (!confirm("Force reset all sessions for " + byname + "?")) return;
          apiPost("/api/admin/resettoken", { targetId: by }, function() { alert("Sessions reset."); });
        }});
      }
    }
    if (items.length) showMenu(rect.left + window.scrollX, rect.bottom + window.scrollY + 2, items);
  });

  /* ===== Like buttons ===== */
  document.addEventListener("click", function(e) {
    var btn = e.target.closest(".like-btn");
    if (!btn) return;
    btn.disabled = true;
    fetch("/api/like", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type: btn.dataset.type, id: btn.dataset.id, thread: btn.dataset.thread, postId: btn.dataset.post })
    }).then(function(r) { return r.json(); })
      .then(function(d) {
        if (d.error) { alert(d.error); btn.disabled = false; return; }
        btn.textContent = (d.liked ? "Unlike" : "Like") + " (" + d.likes + ")";
        btn.classList.toggle("liked", d.liked);
        btn.disabled = false;
      })
      .catch(function() { btn.disabled = false; });
  });

  /* ===== Hover card ===== */
  var hoverCard = document.createElement("div");
  hoverCard.id = "hover-card";
  document.body.appendChild(hoverCard);
  var hoverTimer = null;
  var activeUid = null;

  function esc(s) {
    return String(s || "").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;");
  }

  document.addEventListener("mouseover", function(e) {
    var el = e.target.closest(".ulink");
    if (!el || !el.dataset.uid) return;
    clearTimeout(hoverTimer);
    var uid = el.dataset.uid;
    hoverTimer = setTimeout(function() {
      if (activeUid === uid && hoverCard.style.display === "block") return;
      activeUid = uid;
      hoverCard.innerHTML = '<span class="muted">Loading...</span>';
      hoverCard.style.display = "block";
      var rx = e.clientX + 14, ry = e.clientY + 6;
      if (rx + 240 > window.innerWidth) rx = e.clientX - 244;
      hoverCard.style.left = rx + "px";
      hoverCard.style.top = ry + "px";
      fetch("/api/user/" + uid).then(function(r) { return r.json(); }).then(function(d) {
        if (d.error) { hoverCard.style.display = "none"; return; }
        hoverCard.innerHTML =
          '<img class="hc-pfp" src="/pfp/' + d.id + '" onerror="this.src=\'/img/DefaultPicture.png\'">' +
          '<div class="hc-name">' + esc(d.username) + '</div>' +
          '<div class="hc-grade">' + (d.grade === "Admin" ? '<span class="badge-admin">Admin</span>' : esc(d.grade)) + '</div>' +
          (d.bio ? '<div class="hc-bio">' + esc(d.bio.substring(0, 80)) + '</div>' : '') +
          '<a href="/users/' + d.id + '/profile" class="hc-link">View profile</a>';
      }).catch(function() { hoverCard.style.display = "none"; });
    }, 350);
  });

  document.addEventListener("mouseout", function(e) {
    var el = e.target.closest(".ulink");
    if (!el) return;
    clearTimeout(hoverTimer);
    hoverTimer = setTimeout(function() {
      hoverCard.style.display = "none";
      activeUid = null;
    }, 200);
  });

  /* ===== Admin tabs ===== */
  // The active tab is remembered in localStorage so that admin actions
  // (ban, pin thread, delete post, etc.) which reload the page via
  // location.reload() land back on the tab the admin was working in,
  // instead of always resetting to "Controls".
  var ADMIN_TAB_KEY = "syntra_admin_tab";

  window.showTab = function(name, skipSave) {
    document.querySelectorAll(".tab-panel").forEach(function(p) { p.style.display = "none"; });
    document.querySelectorAll(".tab-btn").forEach(function(b) { b.classList.remove("active"); });
    var panel = document.getElementById("tab-" + name);
    if (!panel) return;
    panel.style.display = "block";
    document.querySelectorAll(".tab-btn").forEach(function(b) {
      var oc = b.getAttribute("onclick") || "";
      if (oc.indexOf("'" + name + "'") !== -1) b.classList.add("active");
    });
    if (!skipSave) {
      try { localStorage.setItem(ADMIN_TAB_KEY, name); } catch (e) {}
    }
    if (name === "db") loadDbTree();
  };

  // main.js is loaded at the end of <body>, so the DOM is already parsed by
  // the time this runs — no need to wait for DOMContentLoaded (which may
  // have already fired).
  (function restoreAdminTab() {
    if (!document.querySelector(".admin-tabs")) return;
    var saved = null;
    try { saved = localStorage.getItem(ADMIN_TAB_KEY); } catch (e) {}
    if (saved && document.getElementById("tab-" + saved)) {
      window.showTab(saved, true);
    }
  })();

  /* ===== DB Browser ===== */
  function loadDbTree() {
    var box = document.getElementById("db-browser");
    if (!box) return;
    fetch("/api/admin/db/tree").then(function(r) { return r.json(); })
      .then(function(d) {
        if (!d.ok) { box.innerHTML = "<p>Error loading tree.</p>"; return; }
        box.innerHTML = renderTree(d.tree);
      }).catch(function() { box.innerHTML = "<p>Failed to load.</p>"; });
  }

  function renderTree(tree) {
    function renderNodes(nodes) {
      if (!nodes || !nodes.length) return "";
      var s = "<ul>";
      nodes.forEach(function(n) {
        if (n.type === "dir") {
          s += "<li><span class='tree-dir' onclick='toggleDir(this)'>" + esc(n.name) + "</span>";
          s += "<div style='display:none'>" + renderNodes(n.children) + "</div></li>";
        } else {
          var kb = n.size < 1024 ? n.size + "B" : (n.size/1024).toFixed(1) + "KB";
          s += "<li><span class='tree-file' onclick='viewFile(" + JSON.stringify(n.path) + ")'>" + esc(n.name) + "</span><span class='tree-size'>" + kb + "</span></li>";
        }
      });
      return s + "</ul>";
    }
    var s = "<div class='dbtree'><strong>Users/Admin</strong>" + renderNodes(tree.users.Admin) +
            "<strong>Users/Default</strong>" + renderNodes(tree.users.Default) +
            "<strong>DataBase/Thread</strong>" + renderNodes(tree.threads) + "</div>";
    return s;
  }

  window.toggleDir = function(el) {
    var next = el.nextElementSibling;
    if (next) next.style.display = next.style.display === "none" ? "block" : "none";
  };

  window.viewFile = function(fp) {
    fetch("/api/admin/db/file?path=" + encodeURIComponent(fp))
      .then(function(r) { return r.json(); })
      .then(function(d) {
        if (!d.ok) { alert(d.error); return; }
        var box = document.getElementById("file-viewer-box");
        var pathEl = document.getElementById("file-viewer-path");
        var content = document.getElementById("file-viewer-content");
        if (box) box.style.display = "block";
        if (pathEl) pathEl.textContent = fp.split(/[\\/]/).slice(-3).join("/");
        if (content) content.textContent = d.content;
      }).catch(function() { alert("Failed to load file."); });
  };

})();
