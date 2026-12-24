const router = require("express").Router();
const db = require("../config/database");
const { requireAuth } = require("../lib/security");

const JENIS = ["banner", "profil", "pengumuman", "berita", "galeri", "perangkat",
  "sejarah", "visimisi", "agenda", "potensi", "lembaga", "apbdes", "layanan", "unduhan", "kontak", "sosial",
  "sambutan", "menu", "wisata", "statistik", "jam", "idm"];
const KOLOM = "id, jenis, judul, isi, info, tayang, dibuat, gambar IS NOT NULL AS ada_gambar";

const wrap = (fn) => (req, res) =>
  fn(req, res).catch((err) => {
    console.error("Konten error:", err.message);
    res.status(500).json({ message: "Gagal memproses konten" });
  });

// Publik: hanya yang ditayangkan
router.get("/", wrap(async (req, res) => {
  const r = await db.query(`SELECT ${KOLOM} FROM konten WHERE tayang ORDER BY dibuat DESC LIMIT 300`);
  res.json(r.rows);
}));

router.get("/gambar/:id", wrap(async (req, res) => {
  const r = await db.query("SELECT gambar FROM konten WHERE id = $1 AND tayang", [parseInt(req.params.id) || 0]);
  const data = r.rows[0]?.gambar;
  if (!data) return res.status(404).end();
  res.type("image/jpeg").set("Cache-Control", "no-cache");
  res.send(Buffer.from(data.split(",")[1], "base64"));
}));

// Di bawah ini wajib login
router.use(requireAuth);

router.get("/semua", wrap(async (req, res) => {
  const r = await db.query(`SELECT ${KOLOM} FROM konten ORDER BY dibuat DESC`);
  res.json(r.rows);
}));

function baca(body) {
  // Di Netlify, body bisa datang sebagai Buffer
  if (Buffer.isBuffer(body)) {
    try { body = JSON.parse(body.toString("utf8")); } catch { return null; }
  }
  const { jenis, judul, isi = "", info = "", gambar = null, tayang = true } = body || {};
  if (!JENIS.includes(jenis) || !String(judul || "").trim()) return null;
  if (gambar && (!/^data:image\/jpeg;base64,/.test(gambar) || gambar.length > 700000)) return null;
  return [jenis, String(judul).trim(), String(isi), gambar, Boolean(tayang), String(info).trim()];
}

router.post("/", wrap(async (req, res) => {
  const data = baca(req.body);
  if (!data) return res.status(400).json({ message: "Judul wajib diisi dan gambar harus valid" });
  await db.query("INSERT INTO konten (jenis, judul, isi, gambar, tayang, info) VALUES ($1,$2,$3,$4,$5,$6)", data);
  res.status(201).json({ message: "Tersimpan" });
}));

// Gambar lama dipertahankan kalau tidak diganti
router.put("/:id", wrap(async (req, res) => {
  const data = baca(req.body);
  if (!data) return res.status(400).json({ message: "Judul wajib diisi dan gambar harus valid" });
  await db.query(
    "UPDATE konten SET jenis=$1, judul=$2, isi=$3, gambar=COALESCE($4, gambar), tayang=$5, info=$6 WHERE id=$7",
    [...data, parseInt(req.params.id) || 0]
  );
  res.json({ message: "Tersimpan" });
}));

router.delete("/:id", wrap(async (req, res) => {
  await db.query("DELETE FROM konten WHERE id = $1", [parseInt(req.params.id) || 0]);
  res.json({ message: "Terhapus" });
}));

module.exports = router;
