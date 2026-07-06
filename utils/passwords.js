const crypto = require("crypto");

// Password hashing using Node's built-in scrypt (no external/native dependency).
// Format stored in Data.json: "scrypt$<saltHex>$<hashHex>"
const KEYLEN = 64;

function hashPassword(plain) {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(String(plain), salt, KEYLEN).toString("hex");
  return `scrypt$${salt}$${hash}`;
}

function isHashed(stored) {
  return typeof stored === "string" && stored.startsWith("scrypt$") && stored.split("$").length === 3;
}

function verifyPassword(plain, stored) {
  if (!stored || typeof stored !== "string") return false;

  if (isHashed(stored)) {
    const [, salt, hashHex] = stored.split("$");
    try {
      const derived = crypto.scryptSync(String(plain), salt, KEYLEN);
      const stored_ = Buffer.from(hashHex, "hex");
      if (derived.length !== stored_.length) return false;
      return crypto.timingSafeEqual(derived, stored_);
    } catch {
      return false;
    }
  }

  // Legacy plaintext password (pre-v1.2). Compare directly so existing
  // accounts keep working; caller is responsible for rehashing on success.
  try {
    const a = Buffer.from(String(plain));
    const b = Buffer.from(String(stored));
    if (a.length !== b.length) return false;
    return crypto.timingSafeEqual(a, b);
  } catch {
    return false;
  }
}

function isStrongPassword(pwd) {
  if (!pwd || typeof pwd !== 'string') return false;
  if (pwd.length < 12) return false;
  if (!/[A-Z]/.test(pwd)) return false;
  if (!/[a-z]/.test(pwd)) return false;
  if (!/[0-9]/.test(pwd)) return false;
  if (!/[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(pwd)) return false;
  if (/(.)\1{2,}/.test(pwd)) return false;
  if (/^(password|123456|qwerty|admin)/i.test(pwd)) return false;
  return true;
}

function getPasswordStrength(pwd) {
  if (!pwd) return { score: 0, level: 'Very Weak' };
  
  let score = Math.min(pwd.length * 3, 30);
  if (/[a-z]/.test(pwd)) score += 10;
  if (/[A-Z]/.test(pwd)) score += 10;
  if (/[0-9]/.test(pwd)) score += 10;
  if (/[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(pwd)) score += 20;
  if (/(.)\1{2,}/.test(pwd)) score -= 20;
  
  let level = 'Very Weak';
  if (score >= 80) level = 'Strong';
  else if (score >= 60) level = 'Good';
  else if (score >= 40) level = 'Fair';
  else if (score >= 20) level = 'Weak';
  
  return { score: Math.min(score, 100), level };
}

function generatePassphrase() {
  const words = [
    "alpha", "bravo", "charlie", "delta", "echo", "foxtrot", "golf", "hotel",
    "india", "juliet", "kilo", "lima", "mike", "november", "oscar", "papa",
    "quebec", "romeo", "sierra", "tango", "uniform", "victor", "whiskey", "xray",
    "yankee", "zulu", "able", "castle", "dragon", "eagle", "forest", "garden",
    "heaven", "island", "jungle", "keeper", "lighthouse", "mountain", "nature",
    "ocean", "palace", "quest", "river", "spring", "temple", "universe"
  ];
  
  const numbers = Math.floor(Math.random() * 1000).toString().padStart(3, '0');
  const special = ['!', '@', '#', '$', '%', '^', '&', '*'][Math.floor(Math.random() * 8)];
  
  let passphrase = [];
  for (let i = 0; i < 3; i++) {
    const word = words[Math.floor(Math.random() * words.length)];
    passphrase.push(word.charAt(0).toUpperCase() + word.slice(1));
  }
  
  passphrase.push(numbers);
  passphrase.push(special);
  
  return passphrase.join('-');
}

module.exports = { hashPassword, verifyPassword, isHashed, isStrongPassword, getPasswordStrength, generatePassphrase };
