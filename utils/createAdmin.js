const db = require("./db");
const fs = require("fs");
const path = require("path");
const { hashPassword } = require("./passwords");

const args = process.argv.slice(2);
if (args.length < 2) { console.log("Usage: node utils/createAdmin.js <username> <password>"); process.exit(1); }

const [username, password] = args;
if (db.getUserByUsername(username)) { console.log("Username already taken."); process.exit(1); }

const id = db.getNextUserId();
const user = { Id: id, Username: username, Password: hashPassword(password), Banned: false, Grade: "Admin", Bio: "", Links: [], JoinedAt: new Date().toISOString(), Timeout: null, TokenActive: [] };
db.saveUser(user);

const s = db.getSettings();
if (id === 1) { s.mainAdminId = 1; db.saveSettings(s); }

const def = db.getDefaultPfp();
const dest = path.join(db.ADMIN_DIR, String(id), "pfp.png");
if (fs.existsSync(def)) fs.copyFileSync(def, dest);

console.log("Admin created.");
console.log("ID:", id, "| Username:", username, "| Folder: Users/Admin/" + id);
