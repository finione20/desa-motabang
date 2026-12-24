// Sumber dana: urutan sheet dan warna mengikuti kertas kerja desa
const SUMBER = { ADD: ["ADD", "FFFFFF00"], DD: ["DD", "FFA6714E"], DBH: ["DBH", "FFFF5050"], SA: ["SILPA ADD", "FF00B050"], SD: ["SILPA DD", "FF0070C0"], SDBH: ["SILPA DBH", "FFB19CD9"] };
const OPERASI = { persen: "%", tambah: "+", kurang: "−", kali: "×", bagi: "÷" };
// Lengkapi data lama agar cocok dengan bentuk baru
function normal(d) {
  d.pagu.SDBH ??= d.sheets.length || Object.values(d.pagu).some((v) => v !== "") ? "0" : "";
  d.hitung.forEach((h) => {
    h.id ||= Math.random().toString(36).slice(2, 9);
    h.op ||= "persen";
    h.nilai ??= h.persen ?? "";
    delete h.persen;
  });
  return d;
}
// Hasil tiap hitungan. Boleh memakai hasil baris di atasnya ("H:id")
function hasilHitung(d) {
  const hasil = {};
  const ambil = (k, angka) => k === "ANGKA" ? Number(angka) || 0 : k?.startsWith("H:") ? hasil[k.slice(2)] || 0 : dasarNilai(d, k);
  d.hitung.forEach((h) => {
    const a = ambil(h.dasar, h.angka), b = h.op === "persen" ? (Number(h.nilai) || 0) / 100 : ambil(h.dasar2 || "ANGKA", h.nilai);
    hasil[h.id] = h.op === "tambah" ? a + b : h.op === "kurang" ? a - b : h.op === "bagi" ? (b ? a / b : 0) : a * b;
  });
  return hasil;
}
// Pengali orang/unit; kosong dianggap 1
const pengali = (b) => Number(b.orang) || 1;
const jumlahSheet = (s) => s.luar ? Number(s.total) || 0 : s.baris.reduce((a, b) => a + (Number(b.vol) || 0) * (Number(b.harga) || 0) * pengali(b), 0);
const totalPagu = (d) => Object.keys(SUMBER).reduce((a, k) => a + (Number(d.pagu[k]) || 0), 0);
const dasarNilai = (d, k) => k === "TOTAL" ? totalPagu(d) : Number(d.pagu[k]) || 0;
const titik = (kode) => kode.replace(/ /g, ".");

function buatExcel(ExcelJS, d, tahun, kode) {
  const wb = new ExcelJS.Workbook();
  const RP = '"Rp" #,##0.00;-"Rp" #,##0.00;"Rp" -';
  const garis = Object.fromEntries(["top", "left", "bottom", "right"].map((k) => [k, { style: "thin" }]));
  const setup = { paperSize: 9, fitToPage: true, fitToWidth: 1, fitToHeight: 0, orientation: "portrait" };
  const tulis = (ws, a, v, o = {}) => {
    const c = ws.getCell(a);
    c.value = v;
    c.font = { name: ws.huruf, size: 11, bold: o.tebal };
    if (o.rp) c.numFmt = o.rp === true ? RP : o.rp;
    if (o.warna) c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: o.warna } };
    if (o.garis) c.border = garis;
    c.alignment = { vertical: "top", wrapText: Boolean(o.bungkus), horizontal: o.rata };
    if (o.ubah) c.ubah = o.ubah; // penanda sel yang boleh diedit di pratinjau
    return c;
  };
  const rumus = (formula, result) => ({ formula, result });

  const pagu = wb.addWorksheet("Pagu", { pageSetup: setup });
  pagu.huruf = "Calibri";
  [3, 39, 21.1, 29.3, 17.7].forEach((w, i) => (pagu.getColumn(i + 1).width = w));
  tulis(pagu, "B1", `RENCANA ANGGARAN BIAYA (RAB) DESA MOTABANG T.A ${tahun}`, { tebal: true });
  const masuk = [["Dana Desa", "DD"], ["Alokasi Dana Desa", "ADD"], ["Dana Bagi Hasil", "DBH"], ["SILPA ADD", "SA"], ["SILPA DD", "SD"], ["SILPA DBH", "SDBH"]];
  const selPagu = {};
  masuk.forEach(([n, k], i) => {
    const r = 4 + i;
    selPagu[k] = `C${r}`;
    tulis(pagu, `B${r}`, n, { warna: "FF00B0F0", garis: true });
    tulis(pagu, `C${r}`, Number(d.pagu[k]) || 0, { rp: true, warna: "FF00B0F0", garis: true, ubah: [d.pagu, k] });
  });
  selPagu.TOTAL = "C10";
  tulis(pagu, "B10", "Jumlah", { tebal: true, warna: "FF00B0F0", garis: true });
  tulis(pagu, "C10", rumus("SUM(C4:C9)", totalPagu(d)), { tebal: true, rp: true, warna: "FF00B0F0", garis: true });

  let r = 12;
  const hasil = hasilHitung(d), selHasil = {}, dijumlah = [];
  const sel = (k, angka) => k === "ANGKA" ? String(Number(angka) || 0) : k?.startsWith("H:") ? selHasil[k.slice(2)] || "0" : selPagu[k] || "0";
  const nama = (k, angka) => k === "ANGKA" ? (Number(angka) || 0).toLocaleString("id-ID") : k?.startsWith("H:") ? d.hitung.find((x) => x.id === k.slice(2))?.ket || "hasil hitungan" : k === "TOTAL" ? "total pendapatan" : SUMBER[k]?.[0] || "-";
  d.hitung.forEach((h) => {
    const persen = h.op === "persen", literal = persen || (h.dasar2 || "ANGKA") === "ANGKA";
    const a = sel(h.dasar, h.angka), b = `D${r}`;
    const f = { persen: `${a}*${b}`, tambah: `${a}+${b}`, kurang: `${a}-${b}`, kali: `${a}*${b}`, bagi: `IFERROR(${a}/${b},0)` }[h.op];
    tulis(pagu, `B${r}`, h.ket, { garis: true, bungkus: true, ubah: [h, "ket"] });
    tulis(pagu, `C${r}`, rumus(f, hasil[h.id]), { rp: true, garis: true });
    const isiD = persen ? (Number(h.nilai) || 0) / 100 : literal ? Number(h.nilai) || 0 : rumus(sel(h.dasar2), h.dasar2.startsWith("H:") ? hasil[h.dasar2.slice(2)] || 0 : dasarNilai(d, h.dasar2));
    tulis(pagu, b, isiD, { rp: persen ? "0.##%" : "#,##0.##", garis: true, rata: "center", ubah: literal ? [h, "nilai"] : null });
    tulis(pagu, `E${r}`, `${nama(h.dasar, h.angka)} ${OPERASI[h.op]} ${persen ? `${Number(h.nilai) || 0}%` : nama(h.dasar2 || "ANGKA", h.nilai)}`, { garis: true, bungkus: true });
    selHasil[h.id] = `C${r}`;
    if (h.jumlahkan) dijumlah.push(h);
    r++;
  });
  if (dijumlah.length) {
    tulis(pagu, `B${r}`, "Jumlah hitungan terpilih", { tebal: true, garis: true });
    tulis(pagu, `C${r}`, rumus(dijumlah.map((h) => selHasil[h.id]).join("+"), dijumlah.reduce((a, h) => a + hasil[h.id], 0)), { tebal: true, rp: true, garis: true });
    r++;
  }

  // Satu sheet RAB per kegiatan, urut ADD, DD, DBH, SILPA
  r += 2;
  const awal = r, dipakai = new Set(["pagu"]);
  const urut = Object.keys(SUMBER).flatMap((k) => d.sheets.filter((s) => s.sumber === k));
  urut.forEach((s) => {
    const dasar = (s.nama || "RAB").replace(/[\\/?*:[\]']/g, " ").trim().slice(0, 27) || "RAB";
    let nama = dasar;
    for (let n = 2; dipakai.has(nama.toLowerCase()); n++) nama = `${dasar} ${n}`;
    dipakai.add(nama.toLowerCase());
    const total = buatRab(nama, s);
    const [label, warna] = SUMBER[s.sumber];
    tulis(pagu, `B${r}`, s.nama, { warna, garis: true, ubah: [s, "nama"] });
    tulis(pagu, `C${r}`, rumus(`'${nama}'!I${total}`, jumlahSheet(s)), { rp: true, warna, garis: true });
    tulis(pagu, `D${r}`, label, { warna, garis: true, rata: "center" });
    r++;
  });
  const akhir = Math.max(r - 1, awal);
  r += 2;
  Object.entries(SUMBER).forEach(([k, [label]]) => {
    const pakai = urut.filter((s) => s.sumber === k).reduce((a, s) => a + jumlahSheet(s), 0);
    tulis(pagu, `B${r}`, label, { tebal: true });
    tulis(pagu, `B${r + 1}`, "Pagu", { garis: true });
    tulis(pagu, `C${r + 1}`, rumus(selPagu[k], Number(d.pagu[k]) || 0), { rp: true, garis: true });
    tulis(pagu, `B${r + 2}`, "Jumlah", { garis: true });
    tulis(pagu, `C${r + 2}`, rumus(`SUMIF(D${awal}:D${akhir},"${label}",C${awal}:C${akhir})`, pakai), { rp: true, garis: true });
    tulis(pagu, `B${r + 3}`, "Lebih/kurang", { garis: true });
    tulis(pagu, `C${r + 3}`, rumus(`C${r + 1}-C${r + 2}`, (Number(d.pagu[k]) || 0) - pakai), { rp: true, garis: true });
    r += 5;
  });

  function buatRab(nama, s) {
    const ws = wb.addWorksheet(nama, { pageSetup: setup, properties: { tabColor: { argb: SUMBER[s.sumber][1] } } });
    ws.huruf = "Tahoma";
    [9, 5.4, 11.7, 9.3, 32.3, 6, 9, 15, 16].forEach((w, i) => (ws.getColumn(i + 1).width = w));
    ["RENCANA ANGGARAN BIAYA", "DESA MOTABANG KECAMATAN LOLAK", `TAHUN ANGGARAN ${tahun}`].forEach((t, i) => {
      ws.mergeCells(`A${i + 1}:I${i + 1}`);
      tulis(ws, `A${i + 1}`, t, { tebal: true, rata: "center" });
    });
    const cari = (k) => (kode.kegiatan.find((x) => x.kode === k)?.nama || "").replace(/^Sub Bidang |\s*\(Maksimal.*\)|\*+/g, "");
    const bagian = s.kegiatan.split(" ");
    const info = [["Bidang", `${bagian[0]}. ${cari(bagian[0])}`], ["Sub Bidang", `${bagian.slice(0, 2).join(".")}. ${cari(bagian.slice(0, 2).join(" "))}`],
      ["Kegiatan", `${titik(s.kegiatan)}. ${s.namaKegiatan}`], ["Waktu Pelaksanaan", s.waktu], ["Sumber Dana", SUMBER[s.sumber][0]], ["Output/Keluaran", s.output]];
    info.forEach(([a, b], i) => {
      tulis(ws, `A${5 + i}`, a);
      ws.mergeCells(`D${5 + i}:I${5 + i}`);
      tulis(ws, `D${5 + i}`, `: ${b}`, { bungkus: true, ubah: i === 3 ? [s, "waktu", ": "] : i === 5 ? [s, "output", ": "] : null });
      if (b.length > 70) ws.getRow(5 + i).height = 15 * Math.ceil(b.length / 70);
    });
    let n = 12;
    const baris = (kd, uraian, o = {}) => {
      ws.mergeCells(`B${n}:E${n}`);
      tulis(ws, `A${n}`, kd, { garis: true, tebal: o.tebal });
      tulis(ws, `B${n}`, uraian, { garis: true, tebal: o.tebal, bungkus: true, rata: o.rata, ubah: o.b && [o.b, "uraian", "- "] });
      tulis(ws, `F${n}`, o.vol ?? "", { garis: true, rata: "center", ubah: o.b && [o.b, "vol"] });
      tulis(ws, `G${n}`, o.sat ?? "", { garis: true, ubah: o.b && [o.b, "sat"] });
      tulis(ws, `H${n}`, o.harga ?? "", { garis: true, rp: "#,##0", ubah: o.b && [o.b, "harga"] });
      tulis(ws, `I${n}`, o.jumlah ?? "", { garis: true, rp: "#,##0", tebal: o.tebal, ubah: o.luar && [o.luar, "total"] });
      if (uraian.length > 62) ws.getRow(n).height = 15 * Math.ceil(uraian.length / 62);
      return n++;
    };
    baris("NO.", "URAIAN", { tebal: true, rata: "center", vol: "VOLUME", harga: "HARGA SATUAN (Rp)", jumlah: "JUMLAH (Rp)" });
    ws.mergeCells("F12:G12");
    ws.getRow(12).height = 30;
    ["H12", "I12"].forEach((a) => (ws.getCell(a).alignment = { wrapText: true, vertical: "middle", horizontal: "center" }));
    ["A12", "B12", "F12", "H12", "I12"].forEach((a) => (ws.getCell(a).fill = { type: "pattern", pattern: "solid", fgColor: { argb: SUMBER[s.sumber][1] } }));
    const isi = [];
    if (s.luar) isi.push(baris("", "RAB terlampir (dihitung terpisah)", { jumlah: jumlahSheet(s), luar: s }));
    else {
      const tampil = new Set();
      [...s.baris].sort((a, b) => a.rek.localeCompare(b.rek, "id", { numeric: true })).forEach((b) => {
        const p = b.rek.split(" ");
        p.forEach((_, i) => {
          const k = p.slice(0, i + 1).join(" ");
          if (tampil.has(k)) return;
          tampil.add(k);
          baris(titik(k), kode.rekening.find((x) => x.kode === k)?.nama || "", { tebal: i < 3 });
        });
        const v = Number(b.vol) || 0, h = Number(b.harga) || 0;
        isi.push(baris("", `- ${b.uraian}`, { b, vol: v, sat: b.sat, harga: h, jumlah: rumus(pengali(b) === 1 ? `F${n}*H${n}` : `F${n}*H${n}*${pengali(b)}`, v * h * pengali(b)) }));
      });
    }
    const total = baris("", "JUMLAH (Rp)", { tebal: true, jumlah: rumus(isi.length ? isi.map((x) => `I${x}`).join("+") : "0", jumlahSheet(s)) });
    const t = d.ttd;
    [[2, "", t.tempat], [3, "Menyetujui,", ""], [4, t.kiriJabatan, t.kananJabatan], [8, t.kiriNama, t.kananNama]].forEach(([geser, a, b]) => {
      const k = { 2: [null, "tempat"], 4: ["kiriJabatan", "kananJabatan"], 8: ["kiriNama", "kananNama"] }[geser] || [];
      tulis(ws, `B${total + geser}`, a, { tebal: geser === 8, ubah: k[0] && [t, k[0]] });
      tulis(ws, `G${total + geser}`, b, { tebal: geser === 8, ubah: k[1] && [t, k[1]] });
    });
    return total;
  }
  return wb;
}
if (typeof module !== "undefined") module.exports = { buatExcel };
