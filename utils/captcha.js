const crypto = require("crypto");

const store = new Map();

function generateCaptcha() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let text = "";
  for (let i = 0; i < 6; i++) text += chars[Math.floor(Math.random() * chars.length)];
  const id = crypto.randomBytes(16).toString("hex");
  store.set(id, { text, expires: Date.now() + 5 * 60 * 1000 });
  setTimeout(() => store.delete(id), 5 * 60 * 1000);
  return { id, text };
}

function verifyCaptcha(id, answer) {
  const entry = store.get(id);
  if (!entry) return false;
  if (Date.now() > entry.expires) { store.delete(id); return false; }
  const ok = entry.text === (answer || "").toUpperCase().trim();
  if (ok) store.delete(id);
  return ok;
}

function renderCaptchaSvg(text) {
  const w = 220, h = 70;
  const rng = (min, max) => min + Math.random() * (max - min);
  let lines = "";
  for (let i = 0; i < 6; i++) {
    lines += `<line x1="${rng(0,w)}" y1="${rng(0,h)}" x2="${rng(0,w)}" y2="${rng(0,h)}" stroke="rgba(120,120,120,0.4)" stroke-width="1"/>`;
  }
  let dots = "";
  for (let i = 0; i < 40; i++) {
    const r = Math.floor(rng(80,200)), g = Math.floor(rng(80,200)), b = Math.floor(rng(80,200));
    dots += `<rect x="${rng(0,w)}" y="${rng(0,h)}" width="2" height="2" fill="rgba(${r},${g},${b},0.3)"/>`;
  }
  let chars = "";
  for (let i = 0; i < text.length; i++) {
    const x = 18 + i * 32 + rng(-2, 2);
    const y = 44 + rng(-5, 5);
    const rot = rng(-15, 15);
    const size = Math.floor(rng(22, 30));
    const r = Math.floor(rng(180, 255)), g = Math.floor(rng(180, 255)), b = Math.floor(rng(180, 255));
    chars += `<text x="${x}" y="${y}" font-family="monospace" font-size="${size}" font-weight="bold" fill="rgb(${r},${g},${b})" transform="rotate(${rot},${x},${y})">${text[i]}</text>`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" style="background:#1a1a1a">${lines}${dots}${chars}</svg>`;
}

module.exports = { generateCaptcha, verifyCaptcha, renderCaptchaSvg };
