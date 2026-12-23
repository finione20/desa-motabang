// Hash password + token login, memakai modul bawaan Node (tanpa install paket baru)
const crypto = require("crypto");
const { promisify } = require("util");

const scrypt = promisify(crypto.scrypt);
const TOKEN_TTL = 2 * 60 * 60; // 2 jam (detik)

function getSecret() {
  const secret = process.env.TOKEN_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error("TOKEN_SECRET belum diatur (minimal 32 karakter)");
  }
  return secret;
}

async function hashPassword(password) {
  const salt = crypto.randomBytes(16);
  const hash = await scrypt(password, salt, 64);
  return `scrypt$${salt.toString("hex")}$${hash.toString("hex")}`;
}

const safeEqual = (a, b) => a.length === b.length && crypto.timingSafeEqual(a, b);

// needsUpgrade = true kalau password di database masih teks biasa
async function verifyPassword(password, stored) {
  if (stored.startsWith("scrypt$")) {
    const [, salt, hash] = stored.split("$");
    const expected = Buffer.from(hash || "", "hex");
    const actual = await scrypt(password, Buffer.from(salt || "", "hex"), 64);
    return { ok: safeEqual(actual, expected), needsUpgrade: false };
  }
  const ok = stored !== "" && safeEqual(Buffer.from(password), Buffer.from(stored.trim()));
  return { ok, needsUpgrade: ok };
}

const sign = (data) => crypto.createHmac("sha256", getSecret()).update(data).digest("base64url");

function createToken(user) {
  const exp = Math.floor(Date.now() / 1000) + TOKEN_TTL;
  const payload = Buffer.from(JSON.stringify({ id: user.id, role: user.role, exp })).toString("base64url");
  return `${payload}.${sign(payload)}`;
}

function readToken(token) {
  const [payload, signature] = String(token).split(".");
  if (!payload || !signature) return null;
  if (!safeEqual(Buffer.from(signature), Buffer.from(sign(payload)))) return null;
  const data = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
  return data.exp > Date.now() / 1000 ? data : null;
}

function requireAuth(req, res, next) {
  try {
    const [type, token] = (req.headers.authorization || "").split(" ");
    const user = type === "Bearer" && token ? readToken(token) : null;
    if (!user) {
      return res.status(401).json({ message: "Sesi tidak valid, silakan login kembali" });
    }
    req.user = user;
    next();
  } catch (err) {
    console.error("Auth error:", err.message);
    res.status(500).json({ message: "Server error" });
  }
}

module.exports = { hashPassword, verifyPassword, createToken, requireAuth };
