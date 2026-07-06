const express = require("express");
const router = express.Router();
const db = require("../utils/db");
const { page } = require("../utils/html");
const { optionalLogin } = require("../middleware/auth");

function staticPage(title, body) {
  return (req, res) => {
    const settings = db.getSettings();
    res.send(page(title, `<div class="static-content">${body}</div>`, req.user || null, settings));
  };
}

router.get("/Rules", optionalLogin, staticPage("Rules", `
  <h2>Forum Rules</h2>
  <ol>
    <li>Treat all members with respect.</li>
    <li>No spam, advertising, or self-promotion without permission.</li>
    <li>No harassment, hate speech, or personal attacks.</li>
    <li>Keep posts relevant to the thread category.</li>
    <li>No illegal content of any kind.</li>
    <li>Respect administrators and their decisions.</li>
    <li>Do not share other users' personal information.</li>
    <li>Accounts found violating these rules may be banned without warning.</li>
  </ol>`));

router.get("/Legal", optionalLogin, staticPage("Legal Notice", `
  <p>This forum is operated independently. All content posted by users is the sole responsibility of those users.</p>
  <p>The administrators reserve the right to remove any content that violates the forum rules or applicable law without prior notice.</p>`));

router.get("/Privacy", optionalLogin, staticPage("Privacy Policy", `
  <p>We collect only the information necessary to operate this forum: your username, hashed credentials, and your posts.</p>
  <p>We do not sell or share your data with third parties.</p>
  <p>You may request deletion of your account by contacting an administrator.</p>`));

router.get("/FAQ", optionalLogin, staticPage("FAQ", `
  <h3>How do I create an account?</h3>
  <p>Click Sign Up in the top navigation and fill in the form.</p>
  <h3>How do I post?</h3>
  <p>Navigate to a thread and use the post form at the bottom of the page. You must be logged in.</p>
  <h3>My account was banned.</h3>
  <p>Contact an administrator via Discord to appeal.</p>
  <h3>Can I change my username?</h3>
  <p>Only an administrator can rename accounts. Contact one via Discord.</p>`));

module.exports = router;
