const router = require("express").Router();
const db = require("../config/database");

// Tabel dibuat otomatis, jadi template.sql tidak perlu dijalankan manual
let siap;
const siapkan = () => (siap ||= db.query(
  `CREATE TABLE IF NOT EXISTS public.template_surat (
     id serial primary key, nama text not null unique, file text not null,
     kolom jsonb not null default '[]', diubah timestamptz not null default now());
   ALTER TABLE public.template_surat ENABLE ROW LEVEL SECURITY;
   CREATE TABLE IF NOT EXISTS public.surat_sembunyi (nama text primary key);
   ALTER TABLE public.surat_sembunyi ENABLE ROW LEVEL SECURITY;`
).catch((err) => { siap = null; throw err; }));

const wrap = (fn) => (req, res) =>
  siapkan().then(() => fn(req, res)).catch((err) => {
    console.error("Template error:", err.message);
    res.status(500).json({ message: `Database gagal (kode ${err.code || "tidak diketahui"})` });
  });
const id = (req) => parseInt(req.params.id) || 0;

router.get("/", wrap(async (req, res) => {
  res.json((await db.query("SELECT id, nama FROM template_surat ORDER BY nama")).rows);
}));

// Jenis surat bawaan yang dihapus dari daftar
router.get("/sembunyi", wrap(async (req, res) => {
  res.json((await db.query("SELECT nama FROM surat_sembunyi")).rows.map((r) => r.nama));
}));

router.put("/sembunyi", wrap(async (req, res) => {
  let body = req.body;
  if (Buffer.isBuffer(body)) body = JSON.parse(body.toString("utf8"));
  const nama = String(body?.nama || "").slice(0, 50);
  if (!nama) return res.status(400).json({ message: "Nama wajib diisi" });
  await db.query(body.sembunyi
    ? "INSERT INTO surat_sembunyi (nama) VALUES ($1) ON CONFLICT DO NOTHING"
    : "DELETE FROM surat_sembunyi WHERE nama = $1", [nama]);
  res.json({ message: "Tersimpan" });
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
