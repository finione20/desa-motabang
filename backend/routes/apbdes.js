const router = require("express").Router();
const db = require("../config/database");
// Aturan yang sama dengan di browser
const { periksa, rekap, normal } = require("../../frontend/js/apbdes-excel.js");

let siap;
const siapkan = () => (siap ||= db.query(
  `CREATE TABLE IF NOT EXISTS public.apbdes (
     tahun int primary key, data jsonb not null, final boolean not null default false,
     diubah timestamptz not null default now());
   ALTER TABLE public.apbdes ENABLE ROW LEVEL SECURITY;
   CREATE TABLE IF NOT EXISTS public.apbdes_terbit (tahun int primary key, jenis text not null);
   ALTER TABLE public.apbdes_terbit ENABLE ROW LEVEL SECURITY;`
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

// Ringkasan untuk warga: hanya angka total dan nama bidang resmi.
// Nama kegiatan, rincian barang, harga, dan nama orang tidak pernah ikut.
async function ringkasan(tahun, jenis) {
  const row = (await db.query(`SELECT data FROM ${tabel(jenis)} WHERE tahun = $1 AND final`, [tahun])).rows[0];
  if (!row) return null;
  const kegiatan = (await db.query("SELECT kode, nama FROM apbdes_kegiatan WHERE tingkat = 1")).rows;
  const baris = rekap(normal(row.data), { kegiatan })
    .filter((b) => !b.kunci.includes("/") && (b.tebal || b.angka[0]))
    .map((b) => ({ uraian: b.uraian, tebal: !!b.tebal, jumlah: b.kosong ? null : b.angka[0] }));
  return { tahun, jenis, baris };
}
const terbit = async (tahun) => (await db.query("SELECT jenis FROM apbdes_terbit WHERE tahun = $1", [tahun])).rows[0]?.jenis || null;

router.get("/:tahun/publik", wrap(async (req, res) => {
  res.json({ terbit: await terbit(th(req)), ringkasan: await ringkasan(th(req), jenisDari(req)) });
}));
router.put("/:tahun/publik", wrap(async (req, res) => {
  let body = req.body;
  if (Buffer.isBuffer(body)) body = JSON.parse(body.toString("utf8"));
  if (body?.terbit !== true) await db.query("DELETE FROM apbdes_terbit WHERE tahun = $1", [th(req)]);
  else if (!(await ringkasan(th(req), jenisDari(req)))) return res.status(409).json({ message: "Hanya APBDes final yang bisa ditampilkan" });
  else await db.query("INSERT INTO apbdes_terbit (tahun, jenis) VALUES ($1, $2) ON CONFLICT (tahun) DO UPDATE SET jenis = EXCLUDED.jenis", [th(req), jenisDari(req)]);
  res.json({ message: "Tersimpan" });
}));

// Tanpa login: hanya tahun terbaru yang sudah diterbitkan
const publik = require("express").Router();
publik.get("/", wrap(async (req, res) => {
  const t = (await db.query("SELECT tahun, jenis FROM apbdes_terbit ORDER BY tahun DESC LIMIT 1")).rows[0];
  res.json((t && (await ringkasan(t.tahun, t.jenis))) || null);
}));
router.publik = publik;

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
  // Draft boleh belum lengkap, finalisasi tidak
  if (body.final === true) {
    let masalah;
    try { masalah = periksa(body.data); } catch { return res.status(400).json({ message: "Susunan data tidak dikenali" }); }
    if (masalah.length) return res.status(422).json({ message: `Belum bisa difinalisasi. ${masalah[0].teks}${masalah.length > 1 ? ` (dan ${masalah.length - 1} hal lain)` : ""}` });
  }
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
