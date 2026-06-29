const fs = require("fs");
const path = require("path");
const logsDir = path.join(__dirname, "../logs");
function ts() { return new Date().toISOString(); }
function w(file, msg) { fs.appendFileSync(path.join(logsDir, file), `[${ts()}] ${msg}\n`); }
function logConnection(u, ip) { w("connection.log", `LOGIN | User: ${u} | IP: ${ip}`); }
function logSignup(u, ip) { w("connection.log", `SIGNUP | User: ${u} | IP: ${ip}`); }
function logLogout(u, ip) { w("connection.log", `LOGOUT | User: ${u} | IP: ${ip}`); }
function logDelete(type, target, by) { w("deletelogs.log", `DELETE ${type} | Target: ${target} | By: ${by}`); }
function logBan(target, by) { w("banlogs.log", `BAN | Target: ${target} | By: ${by}`); }
function logUnban(target, by) { w("banlogs.log", `UNBAN | Target: ${target} | By: ${by}`); }
function logRename(target, oldName, newName, by) { w("accountlogs.log", `RENAME | Target: ${target} | Old: ${oldName} | New: ${newName} | By: ${by}`); }
function logPasswordChange(u) { w("accountlogs.log", `PASSWORD_CHANGE | User: ${u}`); }
function logPfpChange(u) { w("accountlogs.log", `PFP_CHANGE | User: ${u}`); }
function logPostCreate(postId, thread, by) { w("contentlogs.log", `POST_CREATE | PostID: ${postId} | Thread: ${thread} | By: ${by}`); }
function logCommentCreate(commentId, postId, by) { w("contentlogs.log", `COMMENT_CREATE | CommentID: ${commentId} | PostID: ${postId} | By: ${by}`); }
function logLike(type, targetId, by) { w("contentlogs.log", `LIKE_${type} | TargetID: ${targetId} | By: ${by}`); }
function logAdminAction(action, by) { w("adminlogs.log", `ADMIN_ACTION | ${action} | By: ${by}`); }
function logDatabaseReset(by) { w("adminlogs.log", `DATABASE_RESET | By: ${by}`); }
function logThreadCreate(name, by) { w("adminlogs.log", `THREAD_CREATE | Name: ${name} | By: ${by}`); }
function logSiteToggle(action, by) { w("adminlogs.log", `SITE_TOGGLE | ${action} | By: ${by}`); }
module.exports = { logConnection, logSignup, logLogout, logDelete, logBan, logUnban, logRename, logPasswordChange, logPfpChange, logPostCreate, logCommentCreate, logLike, logAdminAction, logDatabaseReset, logThreadCreate, logSiteToggle };
