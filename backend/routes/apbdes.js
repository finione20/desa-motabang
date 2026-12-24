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
  res.status(500).json({ message: e.code === "42P01" ? "Tabel belum ada. Jalankan apbdes_kode.sql dan apbdes_tambahan.sql di Supabase" : `Database gagal (kode ${e.code || "-"})` });
});

router.get("/kode", wrap(async (req, res) => {
  const ambil = async (t) => (await db.query(`SELECT kode, induk, tingkat, nama, rentang FROM ${t} ORDER BY urutan`)).rows;
  res.json({ kegiatan: await ambil("apbdes_kegiatan"), rekening: await ambil("apbdes_rekening") });
}));

const jenisDari = (req) => (req.query.jenis === "perubahan" ? "perubahan" : "murni");
const tabel = (jenis) => (jenis === "perubahan" ? "apbdes_perubahan" : "apbdes");
const th = (req) => parseInt(req.params.tahun) || 0;
const VERSI = "extract(epoch from diubah)::text";

router.get("/:tahun/riwayat", wrap(async (req, res) => {
  const r = await db.query("SELECT id, waktu FROM apbdes_riwayat WHERE tahun = $1 AND jenis = $2 ORDER BY id DESC LIMIT 10", [th(req), jenisDari(req)]);
  res.json(r.rows);
}));

router.get("/:tahun/riwayat/:id", wrap(async (req, res) => {
  const r = await db.query("SELECT data FROM apbdes_riwayat WHERE id = $1 AND tahun = $2 AND jenis = $3", [parseInt(req.params.id) || 0, th(req), jenisDari(req)]);
  r.rows[0] ? res.json(r.rows[0]) : res.status(404).json({ message: "Versi tidak ditemukan" });
}));

router.get("/:tahun", wrap(async (req, res) => {
  const r = await db.query(`SELECT data, final, ${VERSI} AS versi FROM ${tabel(jenisDari(req))} WHERE tahun = $1`, [th(req)]);
  res.json(r.rows[0] || { data: null, final: false, versi: null });
}));

router.put("/:tahun", wrap(async (req, res) => {
  let body = req.body;
  if (Buffer.isBuffer(body)) body = JSON.parse(body.toString("utf8"));
  const tahun = th(req), jenis = jenisDari(req), t = tabel(jenis);
  if (tahun < 2020 || tahun > 2100 || !body?.data) return res.status(400).json({ message: "Data tidak lengkap" });
  if (jenis === "perubahan") {
    const m = await db.query("SELECT 1 FROM apbdes WHERE tahun = $1 AND final", [tahun]);
    if (!m.rowCount) return res.status(409).json({ message: "Finalisasi APBDes murni dulu" });
  }
  const lama = (await db.query(`SELECT data, diubah::text AS waktu, ${VERSI} AS versi FROM ${t} WHERE tahun = $1`, [tahun])).rows[0];
  // Yang final tidak bisa ditimpa; versi harus sama dengan yang dibuka
  const r = await db.query(
    `INSERT INTO ${t} (tahun, data, final) VALUES ($1, $2, $3)
     ON CONFLICT (tahun) DO UPDATE SET data = EXCLUDED.data, final = EXCLUDED.final, diubah = now()
     WHERE ${t}.final = false AND extract(epoch from ${t}.diubah)::text = $4 RETURNING ${VERSI} AS versi`,
    [tahun, JSON.stringify(body.data), body.final === true, body.dasar ?? null]);
  if (!r.rowCount) return res.status(409).json({ message: "Tidak disimpan: data sudah diubah atau difinalisasi di tempat lain. Muat ulang halaman, isianmu ada di cadangan." });
  if (lama) {
    try {
      await db.query("INSERT INTO apbdes_riwayat (tahun, jenis, data, waktu) VALUES ($1, $2, $3, $4)", [tahun, jenis, JSON.stringify(lama.data), lama.waktu]);
      await db.query("DELETE FROM apbdes_riwayat WHERE tahun = $1 AND jenis = $2 AND id NOT IN (SELECT id FROM apbdes_riwayat WHERE tahun = $1 AND jenis = $2 ORDER BY id DESC LIMIT 10)", [tahun, jenis]);
    } catch (e) { console.error("Riwayat APBDes:", e.message); }
  }
  res.json({ message: "Tersimpan", versi: r.rows[0].versi });
}));

module.exports = router;
