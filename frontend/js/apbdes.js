const API = ["localhost", "127.0.0.1"].includes(location.hostname) ? "http://localhost:3000/api" : "/api";
const $ = (id) => document.getElementById(id);
let user = null;
try { user = JSON.parse(localStorage.getItem("userLogin")); } catch {}
if (!user?.token) location.replace("login.html");
document.documentElement.dataset.theme = localStorage.getItem("desa_motabang_theme") || "light";

let kode, d, final = false, berubah = false;
const pesan = (t) => ($("pesan").textContent = t);
const rp = (n) => "Rp " + (Number(n) || 0).toLocaleString("id-ID");
const awalData = () => ({
  pagu: { ADD: "", DD: "", DBH: "", SA: "", SD: "", SDBH: "" }, sheets: [],
  hitung: [["Perhitungan 20% Dana Desa", "DD", 20], ["Perhitungan 3% Dana Desa", "DD", 3], ["Perhitungan 15% Dana Desa", "DD", 15],
    ["Siltap, tunj., ops dan tunj. BPD", "TOTAL", 30], ["Lainnya", "TOTAL", 70]].map(([ket, dasar, nilai]) => ({ ket, dasar, op: "persen", nilai })),
  ttd: { tempat: "Motabang,    Januari 2027", kiriJabatan: "Sangadi Motabang", kiriNama: "Ismael Dilapanga", kananJabatan: "Kaur ................", kananNama: "……………………………" },
});

async function api(path, method = "GET", body) {
  const res = await fetch(API + path, { method, headers: { Authorization: `Bearer ${user.token}`, "Content-Type": "application/json" }, body: body && JSON.stringify(body) });
  if (res.status === 401) location.replace("login.html");
  const hasil = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(hasil.message || `Server menolak (${res.status})`);
  return hasil;
}

const el = (tag, isi = [], sifat = {}) => {
  const e = Object.assign(document.createElement(tag), sifat);
  e.append(...[].concat(isi));
  return e;
};
// Kotak isian yang langsung menyimpan ke objek
function isian(objek, kunci, sifat = {}, sesudah = ringkas) {
  const i = el("input", [], { ...sifat, value: objek[kunci] ?? "" });
  i.oninput = () => { objek[kunci] = i.value; berubah = true; sesudah(); };
  return i;
}
function pilihan(daftar, nilai, ganti, kosong) {
  const s = el("select", [...(kosong ? [new Option(kosong, "")] : []), ...daftar.map(([v, t]) => new Option(t, v))]);
  s.value = nilai || "";
  s.onchange = () => { berubah = true; ganti(s.value); };
  return s;
}
const tombol = (teks, aksi) => el("button", teks, { type: "button", onclick: aksi });
const label = (teks, anak) => el("label", [teks, anak]);
const tutup = new WeakSet(), kartuDari = new WeakMap();
const panel = (judul, anak, kelas = "", kunci) => {
  const p = el("details", [el("summary", judul), ...anak], { className: `panel ${kelas}`, open: !tutup.has(kunci) });
  if (kunci) p.ontoggle = () => (p.open ? tutup.delete(kunci) : tutup.add(kunci));
  return p;
};
const paguLengkap = () => Object.values(d.pagu).every((v) => v !== "");

let perbarui = [];
const ringkas = () => perbarui.forEach((f) => f());
const hidup = (fn) => { const s = el("strong"); perbarui.push(() => (s.textContent = fn())); return s; };

function gambar() {
  const gulung = scrollY;
  perbarui = [];
  const nama = { ADD: "Pagu ADD", DD: "Pagu Dana Desa", DBH: "Pagu DBH", SA: "SILPA ADD", SD: "SILPA DD", SDBH: "SILPA DBH" };
  const bagian = [panel("1. Pagu anggaran (wajib, isi 0 bila tidak ada)", [
    el("div", Object.keys(SUMBER).map((k) => {
      const i = isian(d.pagu, k, { type: "number", min: 0 });
      const lengkap = paguLengkap();
      i.onchange = () => { if (lengkap !== paguLengkap()) gambar(); };
      return el("div", [label(nama[k], i), el("small", [hidup(() => {
        const pakai = d.sheets.filter((s) => s.sumber === k).reduce((a, s) => a + jumlahSheet(s), 0);
        const sisa = (Number(d.pagu[k]) || 0) - pakai;
        return `${rp(d.pagu[k])} · terpakai ${rp(pakai)} · ${sisa < 0 ? "⚠ LEBIH " : "sisa "}${rp(Math.abs(sisa))}`;
      })])], { className: k });
    }), { className: "grid" }),
    el("p", ["Total pendapatan: ", hidup(() => rp(totalPagu(d)))]),
    el("h3", "Hitung-hitungan (masuk ke sheet Pagu)"),
    ...d.hitung.map((h, n) => {
      const sumber = [...Object.entries(SUMBER).map(([k, v]) => [k, v[0]]), ["TOTAL", "Total pendapatan"],
        ...d.hitung.slice(0, n).map((x, i) => [`H:${x.id}`, `Hasil: ${x.ket || `hitungan ${i + 1}`}`])];
      const nilai = (kunci, teks) => label(teks, isian(h, kunci, { type: "number", step: "any" }));
      const pilih = (kunci, daftar, teks, awal) => label(teks, pilihan(daftar, h[kunci] || awal, (v) => { h[kunci] = v; gambar(); }));
      const centang = el("input", [], { type: "checkbox", checked: !!h.jumlahkan, onchange: () => { h.jumlahkan = centang.checked; berubah = true; ringkas(); } });
      return el("div", [
        label("Nama hitungan", isian(h, "ket", { placeholder: "Mis. 20% Dana Desa" })),
        pilih("dasar", [...sumber, ["ANGKA", "Angka sendiri"]], "Angka pertama"),
        ...(h.dasar === "ANGKA" ? [nilai("angka", "Isi angka")] : []),
        pilih("op", [["persen", "% (persen dari)"], ["tambah", "+ ditambah"], ["kurang", "− dikurangi"], ["kali", "× dikali"], ["bagi", "÷ dibagi"]], "Operasi"),
        ...(h.op === "persen" ? [nilai("nilai", "Persen")] : [pilih("dasar2", [["ANGKA", "Angka sendiri"], ...sumber], "Angka kedua", "ANGKA"),
          ...((h.dasar2 || "ANGKA") === "ANGKA" ? [nilai("nilai", "Isi angka kedua")] : [])]),
        el("div", [el("small", "Hasil "), hidup(() => rp(hasilHitung(d)[h.id]))]),
        el("label", [centang, " Jumlahkan"]),
        tombol("Hapus", () => hapus(d.hitung, n, "Hitungan")),
      ], { className: "grid hitung" });
    }),
    tombol("+ Tambah hitungan", () => { d.hitung.push(normal({ pagu: d.pagu, sheets: d.sheets, hitung: [{ ket: "", dasar: "TOTAL" }] }).hitung[0]); berubah = true; gambar(); }),
    el("p", ["Jumlah yang dicentang: ", hidup(() => { const h = hasilHitung(d); return rp(d.hitung.filter((x) => x.jumlahkan).reduce((a, x) => a + h[x.id], 0)); })]),
  ], "", d.pagu)];

  if (!paguLengkap()) bagian.push(el("p", "Isi semua pagu dulu untuk membuka kertas kerja.", { className: "panel" }));
  else {
    d.sheets.forEach((s, n) => bagian.push(kartu(s, n)));
    bagian.push(el("div", tombol("+ Tambah kegiatan (sheet RAB)", () => {
      d.sheets.push({ nama: "", sumber: "ADD", kegiatan: "", namaKegiatan: "", waktu: "12 (dua belas) Bulan", output: "", luar: false, total: "", baris: [] });
      berubah = true;
      gambar();
    }), { className: "panel" }));
    bagian.push(panel("Tanda tangan", [el("div", Object.keys(d.ttd).map((k) => isian(d.ttd, k)), { className: "grid" })]));
  }
  $("isi").replaceChildren(...bagian);
  $("isi").disabled = final || !!tertunda;
  $("draf").disabled = $("final").disabled = final || !!tertunda;
  ringkas();
  scrollTo(0, gulung);
  jadwal();
}

function kartu(s, n) {
  // Pilihan bertingkat: bidang, sub bidang, kegiatan
  const anak = (induk) => kode.kegiatan.filter((x) => (induk ? x.induk === induk : x.tingkat === 1)).map((x) => [x.kode, `${titik(x.kode)} ${x.nama}`]);
  s.pilih ||= [];
  const [b, sb, k] = s.pilih;
  const atur = (i) => (v) => {
    s.pilih = [...s.pilih.slice(0, i), v];
    const x = i === 2 && kode.kegiatan.find((y) => y.kode === v);
    s.kegiatan = x ? (x.rentang ? v.split("-")[0] : v) : "";
    s.namaKegiatan = x ? x.nama.replace(/\*+/g, "").trim() : "";
    gambar();
  };
  const x = kode.kegiatan.find((y) => y.kode === k);
  const rek = kode.rekening.filter((y) => y.kode.startsWith("5 ") && y.tingkat === 4).map((y) => [y.kode, `${titik(y.kode)} ${y.nama}`]);
  const isiRab = s.luar
    ? [label("Total dari RAB luar (Rp)", isian(s, "total", { type: "number" }))]
    : [el("div", el("table", [
        el("tr", ["Kode belanja", "Uraian", "Orang/unit", "Volume", "Satuan", "Harga satuan", "Jumlah", ""].map((t) => el("th", t))),
        ...s.baris.map((r, m) => el("tr", [cariRek(r, rek), isian(r, "uraian"),
          isian(r, "orang", { type: "number", min: 1, placeholder: "1" }), isian(r, "vol", { type: "number", size: 5 }), isian(r, "sat", { size: 8 }), isian(r, "harga", { type: "number" }),
          hidup(() => rp((Number(r.vol) || 0) * (Number(r.harga) || 0) * pengali(r))),
          el("span", [tombol("Salin", () => { s.baris.splice(m + 1, 0, { ...r }); berubah = true; gambar(); }), tombol("Hapus", () => hapus(s.baris, m, "Baris belanja"))])].map((c) => el("td", c)))),
      ]), { className: "gulir" }),
      tombol("+ Tambah baris belanja", () => { s.baris.push({ rek: "", uraian: "", vol: "", sat: "", harga: "" }); berubah = true; gambar(); })];
  const luar = el("input", [], { type: "checkbox", checked: s.luar, onchange: () => { s.luar = luar.checked; berubah = true; gambar(); } });
  const judul = el("span", [hidup(() => `${s.nama || "Kegiatan baru"} (${SUMBER[s.sumber][0]}) ${rp(jumlahSheet(s))}`)]);
  const p = panel(judul, [
    el("div", [
      label("Nama di Pagu dan nama sheet", isian(s, "nama", { maxLength: 60 })),
      label("Sumber dana", pilihan(Object.entries(SUMBER).map(([v, t]) => [v, t[0]]), s.sumber, (v) => { s.sumber = v; gambar(); })),
      label("Bidang", pilihan(anak(), b, atur(0), "Pilih bidang")),
      label("Sub bidang", pilihan(b ? anak(b) : [], sb, atur(1), "Pilih sub bidang")),
      label("Kegiatan", pilihan(sb ? anak(sb) : [], k, atur(2), "Pilih kegiatan")),
      ...(x?.rentang ? [label("Nomor kegiatan (mis. 1 3 90)", isian(s, "kegiatan")), label("Nama kegiatan", isian(s, "namaKegiatan"))] : []),
      label("Waktu pelaksanaan", isian(s, "waktu")),
      label("Output/keluaran", isian(s, "output")),
    ], { className: "grid" }),
    el("label", [luar, " RAB fisik / dari luar (isi total saja)"]),
    ...isiRab,
    tombol("Gandakan kegiatan", () => { d.sheets.splice(n + 1, 0, { ...structuredClone(s), nama: `${s.nama} (salinan)` }); berubah = true; gambar(); }),
    tombol("Hapus kegiatan ini", () => hapus(d.sheets, n, `Kegiatan "${s.nama || "tanpa nama"}"`)),
  ], s.sumber, s);
  kartuDari.set(s, p);
  p.onfocusin = () => { if (aktif !== s) { aktif = s; jadwal(); } };
  return p;
}

// Semua masalah sekaligus. ekspor: true berarti Excel juga belum bisa dibuat
const riwayat = [];
function hapus(daftar, i, teks) {
  riwayat.push({ daftar, i, item: daftar.splice(i, 1)[0], teks });
  berubah = true;
  gambar();
  tampilUrung();
}
function tampilUrung() {
  const r = riwayat.at(-1);
  $("urung").hidden = !r;
  if (r) $("teksUrung").textContent = `${r.teks} dihapus.`;
}
$("urungkan").onclick = () => {
  const r = riwayat.pop();
  if (!r || final) return;
  r.daftar.splice(r.i, 0, r.item);
  berubah = true;
  gambar();
  tampilUrung();
};
$("tutupUrung").onclick = () => ($("urung").hidden = true);

// Kode rekening: ketik sebagian nama atau kode
function cariRek(r, rek) {
  const teks = ([k, t]) => (t.includes("Alat Tulis") ? `${t} (ATK)` : t);
  const lama = rek.find(([k]) => k === r.rek);
  const i = el("input", [], { value: lama ? teks(lama) : "", placeholder: "Ketik kode atau nama", title: lama?.[1] || "" });
  i.setAttribute("list", "daftarRek");
  i.onchange = () => {
    const cocok = rek.find((x) => teks(x) === i.value);
    r.rek = cocok?.[0] || "";
    i.title = cocok?.[1] || "";
    i.setCustomValidity(cocok || !i.value ? "" : "Pilih salah satu dari daftar");
    i.reportValidity();
    berubah = true;
  };
  if (!$("daftarRek").children.length) $("daftarRek").append(...rek.map((x) => new Option("", teks(x))));
  return i;
}

function masalah() {
  if (!paguLengkap()) return [{ teks: "Pagu belum lengkap (isi 0 bila tidak ada).", ekspor: true }];
  const hasil = [];
  Object.entries(SUMBER).forEach(([k, [nama]]) => {
    const lebih = d.sheets.filter((s) => s.sumber === k).reduce((a, s) => a + jumlahSheet(s), 0) - (Number(d.pagu[k]) || 0);
    if (lebih > 0.005) hasil.push({ teks: `${nama} melebihi pagu ${rp(lebih)}.`, sheet: d.sheets.find((s) => s.sumber === k) });
  });
  d.sheets.forEach((s, n) => {
    const kosong = [!s.nama && "nama", !s.kegiatan && "kegiatan", !s.luar && s.baris.some((b) => !b.rek) && "kode belanja"].filter(Boolean);
    if (kosong.length) hasil.push({ teks: `${s.nama || `Kegiatan ke-${n + 1}`}: lengkapi ${kosong.join(", ")}.`, sheet: s, ekspor: true });
  });
  return hasil;
}

function daftarMasalah() {
  const m = masalah();
  $("masalah").hidden = final || !m.length;
  $("jumlahMasalah").textContent = `${m.length} hal perlu dibereskan sebelum finalisasi`;
  $("isiMasalah").replaceChildren(...m.map((x) => tombol(x.teks, () => {
    document.body.classList.remove("mode-pratinjau");
    $("masalah").open = false;
    const p = x.sheet ? kartuDari.get(x.sheet) : $("isi").querySelector("details");
    if (!p) return;
    p.open = true;
    p.scrollIntoView();
    p.querySelector("summary").focus({ preventScroll: true });
  })));
}

// Cadangan di browser ini, dipisah per tahun
let tertunda = null;
const kunciCadangan = () => `apbdes_cadangan_${tahunLama}`;
function cadangkan() {
  if (!berubah || final || tertunda) return;
  try { localStorage.setItem(kunciCadangan(), JSON.stringify({ waktu: Date.now(), data: d })); }
  catch { pesan("Cadangan otomatis gagal. Segera simpan draft."); }
}
const hapusCadangan = () => { try { localStorage.removeItem(kunciCadangan()); } catch {} };
function cekCadangan() {
  tertunda = null;
  try {
    const c = JSON.parse(localStorage.getItem(kunciCadangan()));
    if (c?.data && !final && JSON.stringify(normal(c.data)) !== JSON.stringify(d)) tertunda = c;
  } catch {}
  $("pulih").hidden = !tertunda;
  if (tertunda) $("waktuCadangan").textContent = `Ada isian belum tersimpan dari ${new Date(tertunda.waktu).toLocaleString("id-ID")}.`;
}
function pilihCadangan(pakai) {
  if (pakai) { riwayat.length = 0; d = tertunda.data; berubah = true; }
  else if (!confirm("Buang cadangan ini? Tidak bisa dikembalikan.")) return;
  else hapusCadangan();
  tertunda = null;
  $("pulih").hidden = true;
  aktif = null;
  gambar();
}
$("pakai").onclick = () => pilihCadangan(true);
$("buang").onclick = () => pilihCadangan(false);

async function simpan(kunci) {
  if (kunci && masalah().length) { $("masalah").open = true; daftarMasalah(); return pesan("Belum bisa difinalisasi. Cek daftar di bawah."); }
  if (kunci && !confirm("Setelah finalisasi, kertas kerja tidak bisa diubah. Lanjutkan?")) return;
  try {
    await api(`/apbdes/${$("tahun").value}`, "PUT", { data: d, final: kunci });
    berubah = false;
    hapusCadangan();
    final = kunci;
    gambar();
    jadwal();
    pesan(kunci ? "Difinalisasi dan dikunci." : "Draft tersimpan.");
  } catch (e) { pesan(e.message); }
}
$("draf").onclick = () => simpan(false);
$("final").onclick = () => simpan(true);
$("ekspor").onclick = async () => {
  const m = masalah().find((x) => x.ekspor);
  if (m) return pesan(m.teks);
  try {
    const isi = await buatExcel(ExcelJS, d, $("tahun").value, kode).xlsx.writeBuffer();
    const a = el("a", [], { href: URL.createObjectURL(new Blob([isi])), download: `KERTAS KERJA APBDES DESA MOTABANG ${$("tahun").value}.xlsx` });
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  } catch (e) { console.error(e); pesan(`Ekspor gagal: ${e.message}`); }
};

async function muat() {
  $("isi").replaceChildren();
  d = null;
  tertunda = null;
  $("pulih").hidden = $("masalah").hidden = true;
  $("lembar").replaceChildren();
  $("tab").replaceChildren();
  try {
    kode ||= await api("/apbdes/kode");
    const h = await api(`/apbdes/${$("tahun").value}`);
    d = normal(h.data || awalData());
    riwayat.length = 0;
    $("urung").hidden = true;
    final = h.final;
    berubah = false;
    aktif = null;
    cekCadangan();
    gambar();
    pesan(final ? "Sudah final (terkunci). Hanya bisa diekspor." : "");
  } catch (e) { pesan(e.message); }
}
let tahunLama = $("tahun").value;
$("tahun").onchange = () => {
  if (berubah && !confirm("Perubahan belum disimpan. Pindah tahun?")) return ($("tahun").value = tahunLama);
  tahunLama = $("tahun").value;
  muat();
};
window.onbeforeunload = () => (berubah ? true : undefined);

// Pratinjau: dibuat dari workbook yang sama dengan hasil ekspor
let aktif = null, tunda;
const jadwal = () => { clearTimeout(tunda); tunda = setTimeout(pratinjau, 200); };
const angka = (n) => (n === "" || n == null ? "" : Number(n).toLocaleString("id-ID", { maximumFractionDigits: 2 }));
const bacaAngka = (t) => { const n = Number(t.replace(/rp|\s|%|\./gi, "").replace(",", ".")); return t.trim() === "" || !Number.isFinite(n) ? "" : String(n); };
const ANGKA = ["ADD", "DD", "DBH", "SA", "SD", "SDBH", "nilai", "vol", "harga", "total"];

function pratinjau() {
  $("status").textContent = final ? "Final, terkunci" : berubah ? "● Belum disimpan" : "Tersimpan";
  if (!d || !kode) return;
  daftarMasalah();
  cadangkan();
  const fokus = document.activeElement?.dataset?.a;
  const wb = buatExcel(ExcelJS, d, $("tahun").value, kode);
  const urut = Object.keys(SUMBER).flatMap((k) => d.sheets.filter((s) => s.sumber === k));
  const no = urut.indexOf(aktif) + 1;
  const ws = wb.worksheets[no];
  $("tab").replaceChildren(...wb.worksheets.map((w, i) => {
    const t = tombol(w.name, () => { aktif = urut[i - 1] || null; pratinjau(); });
    t.setAttribute("aria-pressed", i === no);
    const tab = w.properties.tabColor?.argb;
    if (tab) t.style.borderBottom = `5px solid #${tab.slice(2)}`;
    return t;
  }));
  const gabung = {}, lewati = new Set();
  (ws.model.merges || []).forEach((m) => {
    const [a, z] = m.split(":").map((x) => ws.getCell(x));
    gabung[a.address] = [z.col - a.col + 1, z.row - a.row + 1];
    for (let r = a.row; r <= z.row; r++) for (let c = a.col; c <= z.col; c++) if (r !== a.row || c !== a.col) lewati.add(ws.getCell(r, c).address);
  });
  const kolom = ws.columns.map((k) => Math.round((k.width || 9) * 7));
  const tabel = el("table", el("colgroup", kolom.map((w) => { const c = el("col"); c.style.width = `${w}px`; return c; })));
  tabel.style.width = `${kolom.reduce((a, b) => a + b, 0)}px`;
  tabel.style.fontFamily = `${ws.huruf}, sans-serif`;
  for (let r = 1; r <= ws.rowCount; r++) {
    const tr = tabel.insertRow();
    for (let c = 1; c <= kolom.length; c++) {
      const sel = ws.getCell(r, c);
      if (lewati.has(sel.address)) continue;
      const td = tr.insertCell();
      [td.colSpan, td.rowSpan] = gabung[sel.address] || [1, 1];
      let v = sel.value?.formula ? sel.value.result : sel.value;
      if (typeof v === "number") v = sel.numFmt?.endsWith("%") ? `${angka(v * 100)}%` : (sel.numFmt?.includes("Rp") ? "Rp " : "") + angka(v);
      if (sel.fill?.fgColor) { td.style.background = `#${sel.fill.fgColor.argb.slice(2)}`; td.style.color = "#000"; }
      if (sel.font?.bold) td.style.fontWeight = "700";
      if (sel.border?.top) td.className = "garis";
      td.style.textAlign = sel.alignment?.horizontal || (typeof sel.value === "number" || sel.value?.formula ? "right" : "left");
      if (!sel.ubah || final || tertunda) { td.textContent = v ?? ""; continue; }
      const [obj, k, awalan = ""] = sel.ubah, num = ANGKA.includes(k);
      const teks = () => (num ? angka(obj[k]) : obj[k] ?? "");
      const i = el("input", [], { value: teks(), inputMode: num ? "decimal" : "text", ariaLabel: `${k} sel ${sel.address}` });
      i.dataset.a = sel.address;
      i.style.textAlign = td.style.textAlign;
      i.onchange = () => { obj[k] = num ? bacaAngka(i.value) : i.value; berubah = true; gambar(); };
      i.onkeydown = (e) => { if (e.key === "Enter") i.blur(); };
      td.append(el("div", [awalan, i]));
    }
  }
  $("lembar").replaceChildren(tabel);
  if (fokus) $("lembar").querySelector(`[data-a="${fokus}"]`)?.focus();
}
document.addEventListener("input", (e) => { if (!e.target.closest("#pratinjauKotak")) jadwal(); });
document.addEventListener("change", (e) => { if (!e.target.closest("#pratinjauKotak")) jadwal(); });
document.addEventListener("keydown", (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") { e.preventDefault(); if (!final && !tertunda && d) simpan(false); }
});
$("lihat").onclick = () => document.body.classList.toggle("mode-pratinjau");

muat();
