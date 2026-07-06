const express = require("express");
const router = express.Router();
const { generateCaptcha, renderCaptchaSvg } = require("../utils/captcha");

router.get("/captcha", (req, res) => {
  const c = generateCaptcha();
  res.json({ id: c.id, svg: renderCaptchaSvg(c.text) });
});

module.exports = router;
