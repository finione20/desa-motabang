const router = require("express").Router();
const db = require("../config/database");

let siap;
const siapkan = () => (siap ||= db.query(
  `CREATE TABLE IF NOT EXISTS public.apbdes (
     tahun int primary key, data jsonb not null, final boolean not null default false,
     diubah timestamptz not null default now());
   ALTER TABLE public.apbdes ENABLE ROW LEVEL SECURITY;`
).catch((e) => { siap = null; throw e; }));
const wrap = (fn) => (req, res) => siapkan().then(() => fn(req, res)).catch((e) => {
  console.error("APBDes:", e.message);
  res.status(500).json({ message: e.code === "42P01" ? "Jalankan dulu apbdes_kode.sql di Supabase" : `Database gagal (kode ${e.code || "-"})` });
});

router.get("/kode", wrap(async (req, res) => {
  const ambil = async (t) => (await db.query(`SELECT kode, induk, tingkat, nama, rentang FROM ${t} ORDER BY urutan`)).rows;
  res.json({ kegiatan: await ambil("apbdes_kegiatan"), rekening: await ambil("apbdes_rekening") });
}));

router.get("/:tahun", wrap(async (req, res) => {
  const r = await db.query("SELECT data, final FROM apbdes WHERE tahun = $1", [parseInt(req.params.tahun) || 0]);
  res.json(r.rows[0] || { data: null, final: false });
}));

router.put("/:tahun", wrap(async (req, res) => {
  let body = req.body;
  if (Buffer.isBuffer(body)) body = JSON.parse(body.toString("utf8"));
  const tahun = parseInt(req.params.tahun) || 0;
  if (tahun < 2020 || tahun > 2100 || !body?.data) return res.status(400).json({ message: "Data tidak lengkap" });
  // Yang sudah final tidak bisa ditimpa
  const r = await db.query(
    `INSERT INTO apbdes (tahun, data, final) VALUES ($1, $2, $3)
     ON CONFLICT (tahun) DO UPDATE SET data = EXCLUDED.data, final = EXCLUDED.final, diubah = now()
     WHERE apbdes.final = false RETURNING tahun`,
    [tahun, JSON.stringify(body.data), body.final === true]);
  r.rowCount ? res.json({ message: "Tersimpan" }) : res.status(409).json({ message: "Sudah difinalisasi, tidak bisa diubah" });
}));

module.exports = router;
