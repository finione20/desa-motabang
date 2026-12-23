// TTD & cap Sangadi: hanya untuk pengguna yang sudah login
const router = require("express").Router();
const db = require("../config/database");

router.get("/", async (req, res) => {
  try {
    const r = await db.query("SELECT nama, data FROM aset_surat");
    res.set("Cache-Control", "no-store");
    res.json(Object.fromEntries(r.rows.map((x) => [x.nama, x.data])));
  } catch (err) {
    console.error("Aset error:", err.message);
    res.status(500).json({ message: "Gagal memuat tanda tangan" });
  }
});

module.exports = router;
