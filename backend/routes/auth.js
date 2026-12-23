const express = require("express");
const router = express.Router();
const db = require("../config/database");
const { hashPassword, verifyPassword, createToken } = require("../lib/security");

// Batasi percobaan login: 5 kali gagal per IP, lalu tunggu 15 menit
const MAX_FAILS = 5;
const WINDOW = 15 * 60 * 1000;
const fails = new Map();

router.post("/login", async (req, res) => {
  try {
    const ip = req.ip || req.headers["x-nf-client-connection-ip"] || "unknown";
    let attempt = fails.get(ip);
    if (!attempt || Date.now() > attempt.until) attempt = { count: 0, until: Date.now() + WINDOW };
    if (attempt.count >= MAX_FAILS) {
      return res.status(429).json({ message: "Terlalu banyak percobaan. Coba lagi 15 menit lagi." });
    }
    const reject = () => {
      attempt.count += 1;
      fails.set(ip, attempt);
      return res.status(401).json({ message: "Username atau password salah" });
    };

    let body = req.body;

    if (Buffer.isBuffer(body)) {
      body = JSON.parse(body.toString("utf8"));
    } else if (body && body.type === "Buffer" && Array.isArray(body.data)) {
      body = JSON.parse(Buffer.from(body.data).toString("utf8"));
    } else if (typeof body === "string") {
      body = JSON.parse(body);
    }

    const username = typeof body?.username === "string" ? body.username.trim() : "";
    const password = typeof body?.password === "string" ? body.password.trim() : "";

    if (!username || !password) {
      return res.status(400).json({ message: "Username dan password wajib diisi" });
    }

    const result = await db.query(
      `
      SELECT id, username, password, role
      FROM public.users
      WHERE trim(lower(username)) = trim(lower($1))
      LIMIT 1
      `,
      [username]
    );

    const user = result.rows[0];
    if (!user) return reject();

    const check = await verifyPassword(password, user.password || "");
    if (!check.ok) return reject();
    fails.delete(ip);

    // Password lama (teks biasa) otomatis diubah jadi hash
    if (check.needsUpgrade) {
      try {
        await db.query("UPDATE public.users SET password = $1 WHERE id = $2", [
          await hashPassword(password),
          user.id,
        ]);
      } catch (err) {
        console.error("Gagal menyimpan hash password:", err.message);
      }
    }

    return res.json({
      message: "Login berhasil",
      user: {
        id: user.id,
        username: user.username,
        role: user.role,
        token: createToken(user),
      },
    });
  } catch (err) {
    console.error("Login error:", err.message);
    return res.status(500).json({ message: "Server error" });
  }
});

module.exports = router;