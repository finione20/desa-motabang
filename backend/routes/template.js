const router = require("express").Router();
const db = require("../config/database");

const wrap = (fn) => (req, res) =>
  fn(req, res).catch((err) => {
    console.error("Template error:", err.message);
    res.status(500).json({ message: "Gagal memproses template" });
  });
const id = (req) => parseInt(req.params.id) || 0;

router.get("/", wrap(async (req, res) => {
  res.json((await db.query("SELECT id, nama FROM template_surat ORDER BY nama")).rows);
}));

router.get("/:id", wrap(async (req, res) => {
  const r = await db.query("SELECT nama, file, kolom FROM template_surat WHERE id = $1", [id(req)]);
  r.rows[0] ? res.json(r.rows[0]) : res.status(404).json({ message: "Template tidak ditemukan" });
}));

// Simpan baru, atau perbarui kalau namanya sudah ada
router.post("/", wrap(async (req, res) => {
  let body = req.body;
  if (Buffer.isBuffer(body)) body = JSON.parse(body.toString("utf8"));
  const { nama, file, kolom } = body || {};
  if (!String(nama || "").trim() || typeof file !== "string" || file.length > 3000000 || !Array.isArray(kolom)) {
    return res.status(400).json({ message: "Nama wajib diisi dan file maksimal 2 MB" });
  }
  await db.query(
    `INSERT INTO template_surat (nama, file, kolom) VALUES ($1, $2, $3)
     ON CONFLICT (nama) DO UPDATE SET file = EXCLUDED.file, kolom = EXCLUDED.kolom, diubah = now()`,
    [nama.trim(), file, JSON.stringify(kolom)]
  );
  res.json({ message: "Template tersimpan" });
}));

router.delete("/:id", wrap(async (req, res) => {
  await db.query("DELETE FROM template_surat WHERE id = $1", [id(req)]);
  res.json({ message: "Template dihapus" });
}));

module.exports = router;
