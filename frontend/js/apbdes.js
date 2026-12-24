const API = ["localhost", "127.0.0.1"].includes(location.hostname) ? "http://localhost:3000/api" : "/api";
const $ = (id) => document.getElementById(id);
let user = null;
try { user = JSON.parse(localStorage.getItem("userLogin")); } catch {}
if (!user?.token) location.replace("login.html");
document.documentElement.dataset.theme = localStorage.getItem("desa_motabang_theme") || "light";

let kode, d, final = false, berubah = false;
let kabar = "";
const pesan = (t) => { $("pesan").textContent = kabar = t; tampilBawah(); };
const tampilBawah = () => ($("statusBawah").textContent = kabar || $("status").textContent);
const rp = (n) => "Rp " + (Number(n) || 0).toLocaleString("id-ID");
const awalData = (tahun) => ({
  pagu: { ADD: "", DD: "", DBH: "", SA: "", SD: "", SDBH: "" }, sheets: [],
  hitung: [["Perhitungan 20% Dana Desa", "DD", 20], ["Perhitungan 3% Dana Desa", "DD", 3], ["Perhitungan 15% Dana Desa", "DD", 15],
    ["Siltap, tunj., ops dan tunj. BPD", "TOTAL", 30], ["Lainnya", "TOTAL", 70]].map(([ket, dasar, nilai]) => ({ ket, dasar, op: "persen", nilai })),
  ttd: { tempat: `Motabang,    Januari ${tahun}`, kiriJabatan: "Sangadi Motabang", kiriNama: "Ismael Dilapanga", kananJabatan: "Kaur ................", kananNama: "……………………………" },
});

// Dibaca ulang supaya login di tab lain langsung terpakai
const sesi = () => { try { return JSON.parse(localStorage.getItem("userLogin")) || user; } catch { return user; } };
let versi = null, menyimpan = false, semula = null;
const alamat = (tahun, sisa = "", jenis = $("jenis").value) => `/apbdes/${tahun}${sisa}?jenis=${jenis}`;
const judulTahun = () => $("tahun").value + ($("jenis").value === "perubahan" ? " (PERUBAHAN)" : "");

async function api(path, method = "GET", body) {
  const res = await fetch(API + path, { method, headers: { Authorization: `Bearer ${sesi().token}`, "Content-Type": "application/json" }, body: body && JSON.stringify(body) });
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
// 1500000.5 -> "1.500.000,5"
const ribuan = (v) => {
  const [bulat, koma] = String(v ?? "").split(".");
  return bulat.replace(/\B(?=(\d{3})+(?!\d))/g, ".") + (koma === undefined ? "" : `,${koma}`);
};
// Seperti isian, tetapi angkanya diberi titik ribuan saat diketik
function uang(objek, kunci, sifat = {}, sesudah = ringkas) {
  const i = el("input", [], { inputMode: "decimal", ...sifat, value: ribuan(objek[kunci]) });
  i.oninput = () => {
    const sebelum = i.value.slice(0, i.selectionStart).replace(/[^\d,]/g, "").length;
    const [bulat, ...koma] = i.value.replace(/[^\d,]/g, "").split(",");
    objek[kunci] = bulat.replace(/^0+(?=\d)/, "") + (koma.length ? `.${koma.join("")}` : "");
    i.value = ribuan(objek[kunci]);
    let posisi = 0;
    for (let n = 0; posisi < i.value.length && n < sebelum; posisi++) if (i.value[posisi] !== ".") n++;
    i.setSelectionRange(posisi, posisi);
    berubah = true;
    sesudah();
  };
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

let bukaHitung = false;
const lipatan = (anak) => {
  const p = el("details", [el("summary", "Lanjutan: hitung-hitungan"), ...anak], { className: "lanjutan", open: bukaHitung });
  p.ontoggle = () => (bukaHitung = p.open);
  return p;
};

// Langkah pengisian: 1 Pagu, 2 Kegiatan, 3 Periksa
let langkah = 1;
function keLangkah(n, gulir = true) {
  langkah = Math.min(3, Math.max(1, n));
  document.body.dataset.langkah = langkah;
  document.body.classList.remove("mode-pratinjau");
  document.querySelectorAll("#langkah button").forEach((b) => b.toggleAttribute("aria-current", false));
  document.querySelector(`#langkah [data-ke="${langkah}"]`).setAttribute("aria-current", "step");
  $("mundur").hidden = langkah === 1;
  $("maju").hidden = langkah === 3;
  if (gulir) scrollTo(0, 0);
  if (langkah === 3) muatPublik();
}
document.querySelectorAll("#langkah button").forEach((b) => (b.onclick = () => keLangkah(Number(b.dataset.ke))));
$("mundur").onclick = () => keLangkah(langkah - 1);
$("maju").onclick = () => keLangkah(langkah + 1);

function gambar() {
  const gulung = scrollY;
  const bisaFokus = () => [...$("isi").querySelectorAll("input,select,button,summary")];
  const posisi = bisaFokus().indexOf(document.activeElement);
  perbarui = [];
  const nama = { ADD: "Pagu ADD", DD: "Pagu Dana Desa", DBH: "Pagu DBH", SA: "SILPA ADD", SD: "SILPA DD", SDBH: "SILPA DBH", PAD: "PADes", BK: "Bantuan keuangan", LAIN: "Pendapatan lain" };
  const bagian = [panel("1. Pagu anggaran (wajib, isi 0 bila tidak ada)", [
    el("div", Object.keys(SUMBER).map((k) => {
      const i = uang(d.pagu, k, { placeholder: "0" });
      const lengkap = paguLengkap();
      i.onchange = () => { if (lengkap !== paguLengkap()) gambar(); };
      const hitung = () => {
        const pagu = Number(d.pagu[k]) || 0;
        const pakai = d.sheets.filter((s) => s.sumber === k).reduce((a, s) => a + jumlahSheet(s), 0);
        return { pagu, pakai, sisa: pagu - pakai };
      };
      const bar = el("span");
      const kotak = el("div", [label(`${nama[k]} (Rp)`, i), el("div", bar, { className: "meter" }),
        el("small", ["Terpakai ", hidup(() => rp(hitung().pakai))]),
        el("small", hidup(() => { const { sisa } = hitung(); return `${sisa < 0 ? "⚠ Lebih " : "Sisa "}${rp(Math.abs(sisa))}`; }), { className: "sisa" })],
        { className: `dana ${k}` });
      perbarui.push(() => {
        const { pagu, pakai, sisa } = hitung();
        bar.style.width = `${Math.min(100, pagu > 0 ? (pakai / pagu) * 100 : pakai > 0 ? 100 : 0)}%`;
        kotak.classList.toggle("lebih", sisa < 0);
      });
      return kotak;
    }), { className: "grid pagu" }),
    el("p", ["Total dana tersedia: ", hidup(() => rp(totalPagu(d)))]),
    el("h3", "Pengeluaran pembiayaan (tulis 0 bila tidak ada)"),
    el("div", Object.entries(KELUAR).map(([k, n]) => label(`${n} (Rp)`, uang(d.keluar, k))), { className: "grid" }),
    lipatan([el("div", [label("Batas maksimal (%)", isian(d.batas, "persen", { type: "number" })), label("Kode kegiatan yang dibatasi (pisahkan koma)", isian(d.batas, "kode"))], { className: "grid" }),
    el("p", "Hitungan di bawah tidak wajib. Hasilnya masuk ke sheet Pagu di Excel."),
    ...d.hitung.map((h, n) => {
      const sumber = [...Object.entries(SUMBER).map(([k, v]) => [k, v[0]]), ["TOTAL", "Total pendapatan"],
        ...d.hitung.slice(0, n).map((x, i) => [`H:${x.id}`, `Hasil: ${x.ket || `hitungan ${i + 1}`}`])];
      const nilai = (kunci, teks) => label(teks, kunci === "nilai" && h.op === "persen" ? isian(h, kunci, { type: "number", step: "any" }) : uang(h, kunci));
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
    el("p", ["Jumlah yang dicentang: ", hidup(() => { const h = hasilHitung(d); return rp(d.hitung.filter((x) => x.jumlahkan).reduce((a, x) => a + h[x.id], 0)); })])]),
  ], "l1", d.pagu)];

  if (!paguLengkap()) bagian.push(el("p", "Isi semua pagu di langkah 1 dulu (tulis 0 bila tidak ada).", { className: "panel l2" }));
  else {
    if (!d.sheets.length) bagian.push(el("p", "Belum ada kegiatan. Mulai dengan tombol + Tambah kegiatan di bawah.", { className: "panel l2" }));
    d.sheets.forEach((s, n) => bagian.push(kartu(s, n)));
    bagian.push(el("div", tombol("+ Tambah kegiatan (sheet RAB)", () => {
      d.sheets.push({ nama: "", sumber: "ADD", kegiatan: "", namaKegiatan: "", waktu: "12 (dua belas) Bulan", output: "", luar: false, total: "", baris: [] });
      berubah = true;
      gambar();
    }), { className: "panel l2" }));
    const namaTtd = { tempat: "Tempat dan tanggal", kiriJabatan: "Jabatan kiri (menyetujui)", kiriNama: "Nama kiri", kananJabatan: "Jabatan kanan", kananNama: "Nama kanan" };
    bagian.push(panel("Tanda tangan", [el("div", Object.keys(d.ttd).map((k) => label(namaTtd[k] || k, isian(d.ttd, k))), { className: "grid" })], "l3"));
  }
  isiDaftarRek();
  $("isi").replaceChildren(...bagian);
  $("isi").disabled = final || !!tertunda;
  $("draf").disabled = $("drafBawah").disabled = $("final").disabled = final || !!tertunda;
  ringkas();
  if (posisi >= 0) bisaFokus()[posisi]?.focus({ preventScroll: true });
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
  const rek = daftarBelanja();
  const isiRab = s.luar
    ? [label("Total dari RAB luar (Rp)", uang(s, "total"))]
    : [el("div", el("table", [
        el("tr", ["Kode belanja", "Uraian", "Orang/unit", "Volume", "Satuan", "Harga satuan", "Jumlah", ""].map((t) => el("th", t))),
        ...s.baris.map((r, m) => el("tr", [cariRek(r, rek), isian(r, "uraian", { placeholder: "Mis. Kertas HVS A4" }),
          isian(r, "orang", { type: "number", min: 1, placeholder: "1" }), isian(r, "vol", { type: "number", size: 5, placeholder: "20" }), isian(r, "sat", { size: 8, placeholder: "rim" }), uang(r, "harga", { placeholder: "65.000" }),
          hidup(() => rp((Number(r.vol) || 0) * (Number(r.harga) || 0) * pengali(r))),
          el("span", [tombol("Salin", () => { s.baris.splice(m + 1, 0, { ...r }); berubah = true; gambar(); }), tombol("Hapus", () => hapus(s.baris, m, "Baris belanja"))])].map((c, j) => el("td", c, { className: `k${j}` })))),
      ]), { className: "gulir" }),
      tombol("+ Tambah baris belanja", () => { s.baris.push({ rek: "", uraian: "", vol: "", sat: "", harga: "" }); berubah = true; gambar(); })];
  const luar = el("input", [], { type: "checkbox", checked: s.luar, onchange: () => { s.luar = luar.checked; berubah = true; gambar(); } });
  const judul = el("span", [hidup(() => `${s.nama || "Kegiatan baru"} (${SUMBER[s.sumber][0]}) ${rp(jumlahSheet(s))}`)]);
  isiRab[0].querySelectorAll?.("td").forEach((td) => {
    td.dataset.label = ["Kode belanja", "Uraian", "Orang/unit", "Volume", "Satuan", "Harga satuan (Rp)", "Jumlah", ""][td.cellIndex ?? 0];
    td.querySelector("input")?.setAttribute("aria-label", td.dataset.label);
  });
  const p = panel(judul, [
    el("div", [
      label("Nama di Pagu dan nama sheet", isian(s, "nama", { maxLength: 60, placeholder: "Mis. Operasional Pemdes" })),
      label("Sumber dana", pilihan(Object.entries(SUMBER).map(([v, t]) => [v, t[0]]), s.sumber, (v) => { s.sumber = v; gambar(); })),
      label("Bidang", pilihan(anak(), b, atur(0), "Pilih bidang")),
      label("Sub bidang", pilihan(b ? anak(b) : [], sb, atur(1), "Pilih sub bidang")),
      label("Kegiatan", pilihan(sb ? anak(sb) : [], k, atur(2), "Pilih kegiatan")),
      ...(x?.rentang ? [label("Nomor kegiatan (mis. 1 3 90)", isian(s, "kegiatan")), label("Nama kegiatan", isian(s, "namaKegiatan"))] : []),
      label("Waktu pelaksanaan", isian(s, "waktu")),
      label("Output/keluaran", isian(s, "output", { placeholder: "Mis. 1 paket" })),
    ], { className: "grid" }),
    el("label", [luar, " RAB fisik / dari luar (isi total saja)"]),
    ...isiRab,
    tombol("Gandakan kegiatan", () => { d.sheets.splice(n + 1, 0, { ...structuredClone(s), nama: `${s.nama} (salinan)` }); berubah = true; gambar(); }),
    tombol("Hapus kegiatan ini", () => hapus(d.sheets, n, `Kegiatan "${s.nama || "tanpa nama"}"`)),
  ], `${s.sumber} l2`, s);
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

// Hitungan pemakaian kode belanja: data di layar + yang pernah disimpan di browser ini
const KUNCI_REK = "apbdes_rek_pakai";
const riwayatRek = () => { try { return JSON.parse(localStorage.getItem(KUNCI_REK)) || {}; } catch { return {}; } };
const hitungRek = (data) => data.sheets.flatMap((s) => s.baris).reduce((a, b) => (b.rek ? { ...a, [b.rek]: (a[b.rek] || 0) + 1 } : a), {});
const kunciRek = () => `${$("tahun").value}-${$("jenis").value}`;
function catatRek() {
  try { localStorage.setItem(KUNCI_REK, JSON.stringify({ ...riwayatRek(), [kunciRek()]: hitungRek(d) })); } catch {}
}
const teksRek = ([k, t]) => (t.includes("Alat Tulis") ? `${t} (ATK)` : t);
const daftarBelanja = () => kode.rekening.filter((y) => y.kode.startsWith("5 ") && y.tingkat === 4).map((y) => [y.kode, `${titik(y.kode)} ${y.nama}`]);
function isiDaftarRek() {
  const skor = {};
  Object.values({ ...riwayatRek(), [kunciRek()]: hitungRek(d) }).forEach((h) => Object.entries(h).forEach(([k, n]) => (skor[k] = (skor[k] || 0) + n)));
  $("daftarRek").replaceChildren(...daftarBelanja().sort((a, b) => (skor[b[0]] || 0) - (skor[a[0]] || 0)).map((x) => {
    const o = el("option", [], { value: teksRek(x) });
    if (skor[x[0]]) o.label = "Sering dipakai";
    return o;
  }));
}

// Kode rekening: ketik sebagian nama atau kode
function cariRek(r, rek) {
  const teks = teksRek;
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
  return i;
}

const masalah = () => periksa(d).map((m) => ({ ...m, sheet: d.sheets[m.sheet] }));

function daftarMasalah() {
  const m = masalah();
  $("masalah").hidden = final || !m.length;
  $("lengkap").hidden = final || !!m.length;
  $("lencana").textContent = !final && m.length ? `(${m.length})` : "";
  $("jumlahMasalah").textContent = `${m.length} hal perlu dibereskan sebelum finalisasi`;
  $("isiMasalah").replaceChildren(...m.map((x) => tombol(x.teks, () => {
    keLangkah(paguLengkap() ? 2 : 1, false);
    const p = x.sheet ? kartuDari.get(x.sheet) : $("isi").querySelector(paguLengkap() ? "p.l2" : "details");
    if (!p) return;
    p.open = true;
    p.scrollIntoView();
    p.querySelector("summary")?.focus({ preventScroll: true });
  })));
}

// Daftar kegiatan: cari, lompat, buka/tutup semua
function daftarKegiatan() {
  const semua = d && paguLengkap() ? d.sheets : [];
  const cari = $("cari").value.trim().toLowerCase();
  const cocok = semua.filter((s) => `${s.nama} ${s.kegiatan} ${s.namaKegiatan} ${SUMBER[s.sumber][0]}`.toLowerCase().includes(cari));
  $("nav").hidden = !semua.length;
  $("jumlahKegiatan").textContent = `Daftar kegiatan (${semua.length})`;
  $("isiNav").replaceChildren(...(cocok.length ? cocok.map((s) => {
    const b = tombol(`${s.nama || "Kegiatan baru"} · ${SUMBER[s.sumber][0]} · ${rp(jumlahSheet(s))}`, () => {
      const p = kartuDari.get(s);
      if (!p) return;
      keLangkah(2, false);
      $("nav").open = false;
      p.open = true;
      p.scrollIntoView();
      p.querySelector("summary").focus({ preventScroll: true });
      aktif = s;
      jadwal();
    });
    b.className = s.sumber;
    return b;
  }) : [el("small", "Tidak ada kegiatan yang cocok.")]));
}
const aturSemua = (buka) => d?.sheets.forEach((s) => { const p = kartuDari.get(s); if (p) p.open = buka; });
$("cari").oninput = daftarKegiatan;
$("bukaSemua").onclick = () => aturSemua(true);
$("tutupSemua").onclick = () => aturSemua(false);

// Scroll mouse tidak boleh mengubah angka
document.addEventListener("wheel", (e) => { if (e.target.type === "number" && e.target === document.activeElement) e.target.blur(); }, { passive: true });

// Salin dari tahun sebelumnya, hanya ditawarkan bila tahun ini masih kosong
let lama = null;
async function cekTahunLalu(tahun) {
  try {
    const h = await api(`/apbdes/${tahun - 1}`);
    if ($("tahun").value !== String(tahun) || !h.data) return;
    lama = h.data;
    $("salin").textContent = `Salin dari ${tahun - 1}`;
    $("salin").hidden = false;
  } catch {}
}
$("salin").onclick = () => {
  const tahun = Number($("tahun").value);
  if (!lama || final || tertunda) return pesan(tertunda ? "Pulihkan atau buang cadangan dulu." : "");
  if (!confirm(`Salin data ${tahun - 1} sebagai draft ${tahun}? Isian di layar akan diganti. Periksa lagi pagu dan SILPA.`)) return;
  d = normal(structuredClone(lama));
  d.ttd.tempat = d.ttd.tempat.replaceAll(String(tahun - 1), String(tahun));
  riwayat.length = 0;
  $("urung").hidden = true;
  berubah = true;
  aktif = null;
  $("salin").hidden = true;
  gambar();
  pesan("Sudah disalin. Cek dulu, lalu Simpan draft.");
};

// Mode gelap / terang
function aturTema(tema) {
  document.documentElement.dataset.theme = tema;
  $("tema").textContent = tema === "dark" ? "☀ Terang" : "🌙 Gelap";
}
$("tema").onclick = () => {
  const tema = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
  aturTema(tema);
  try { localStorage.setItem("desa_motabang_theme", tema); } catch {}
};
aturTema(document.documentElement.dataset.theme);

// Riwayat simpan: versi sebelum ditimpa
$("arsip").ontoggle = async () => {
  if (!$("arsip").open) return;
  const wadah = $("isiArsip"), tahun = $("tahun").value, jenis = $("jenis").value;
  wadah.textContent = "Memuat…";
  try {
    const daftar = await api(alamat(tahun, "/riwayat"));
    wadah.replaceChildren(...(daftar.length ? daftar.map((v) => tombol(`Versi ${new Date(v.waktu).toLocaleString("id-ID")}`, async () => {
      if (final || tertunda) return pesan(final ? "Sudah final, tidak bisa dipulihkan." : "Pulihkan atau buang cadangan dulu.");
      if (!confirm("Tampilkan versi ini? Isian di layar diganti dan baru tersimpan setelah Simpan draft.")) return;
      try {
        const h = await api(alamat(tahun, `/riwayat/${v.id}`));
        if ($("tahun").value !== tahun || $("jenis").value !== jenis) return;
        d = normal(h.data);
        riwayat.length = 0;
        $("urung").hidden = true;
        berubah = true;
        aktif = null;
        $("arsip").open = false;
        gambar();
      } catch (e) { pesan(e.message); }
    })) : [el("small", "Belum ada versi sebelumnya.")]));
  } catch (e) { wadah.textContent = e.message; }
};

// Total anggaran per bidang
function ringkasanBidang() {
  const jumlah = {};
  d.sheets.forEach((s) => { const k = s.kegiatan.split(" ")[0]; jumlah[k] = (jumlah[k] || 0) + jumlahSheet(s); });
  const total = Object.values(jumlah).reduce((a, b) => a + b, 0);
  $("bidang").hidden = !total;
  $("isiBidang").replaceChildren(...Object.keys(jumlah).sort().map((k) => {
    const persen = total ? (jumlah[k] / total) * 100 : 0, isi = el("span");
    isi.style.width = `${persen}%`;
    const nama = k ? `${k}. ${(kode.kegiatan.find((x) => x.kode === k)?.nama || "").replace(/\*+/g, "")}` : "Belum pilih bidang";
    return el("div", [el("small", `${nama}: ${rp(jumlah[k])} (${angka(Math.round(persen * 10) / 10)}%)`), el("div", isi, { className: "meter" })]);
  }), el("strong", `Total belanja ${rp(total)}`));
  const b = cekBatas(d);
  $("isiBidang").append(el("p", `${b.lewat ? "⚠ Melebihi batas. " : ""}Kegiatan ${d.batas.kode}: ${angka(b.persen)}% dari belanja (maksimal ${d.batas.persen}%).`, { className: b.lewat ? "peringatan" : "" }));
}

// Peringatan sebelum sesi login habis
function cekSesi() {
  let sisa = Infinity;
  try { sisa = JSON.parse(atob(sesi().token.split(".")[0].replace(/-/g, "+").replace(/_/g, "/"))).exp - Date.now() / 1000; } catch {}
  $("sesi").hidden = !(sisa < 600);
  $("teksSesi").textContent = sisa > 0 ? `Sesi habis ${Math.ceil(sisa / 60)} menit lagi. Simpan draft, lalu` : "Sesi sudah habis.";
}
setInterval(cekSesi, 30000);
cekSesi();

// Cadangan di browser ini, dipisah per tahun
let tertunda = null;
const kunciCadangan = () => `apbdes_cadangan_${tahunLama}${jenisLama === "perubahan" ? "_perubahan" : ""}`;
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
  if (!d || menyimpan) return;
  if (kunci && masalah().length) { keLangkah(3); $("masalah").open = true; daftarMasalah(); return pesan("Belum bisa difinalisasi. Cek daftar di bawah."); }
  if (kunci && !confirm("Setelah finalisasi, kertas kerja tidak bisa diubah. Lanjutkan?")) return;
  try {
    menyimpan = true;
    ({ versi } = await api(alamat($("tahun").value), "PUT", { data: d, final: kunci, dasar: versi }));
    $("arsip").open = false;
    berubah = false;
    $("salin").hidden = true;
    hapusCadangan();
    catatRek();
    final = kunci;
    gambar();
    jadwal();
    pesan(kunci ? "Difinalisasi dan dikunci." : "Draft tersimpan.");
    muatPublik();
  } catch (e) { pesan(e.message); }
  finally { menyimpan = false; }
}
$("draf").onclick = $("drafBawah").onclick = () => simpan(false);
$("final").onclick = () => simpan(true);
$("ekspor").onclick = async () => {
  if (!d) return;
  const m = masalah().find((x) => x.ekspor);
  if (m) return pesan(m.teks);
  try {
    const isi = await buatExcel(ExcelJS, d, judulTahun(), kode, semula).xlsx.writeBuffer();
    const a = el("a", [], { href: URL.createObjectURL(new Blob([isi])), download: `KERTAS KERJA APBDES DESA MOTABANG ${judulTahun()}.xlsx` });
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  } catch (e) { console.error(e); pesan(`Ekspor gagal: ${e.message}`); }
};

async function muat() {
  $("isi").replaceChildren();
  document.body.classList.add("tanpa-data");
  keLangkah(1);
  pesan("");
  d = null;
  versi = null;
  semula = null;
  $("status").textContent = "";
  tertunda = null;
  $("pulih").hidden = $("masalah").hidden = $("nav").hidden = $("salin").hidden = true;
  $("cari").value = "";
  lama = null;
  $("arsip").open = false;
  $("arsip").hidden = $("bidang").hidden = true;
  $("lembar").replaceChildren();
  $("tab").replaceChildren();
  try {
    kode ||= await api("/apbdes/kode");
    const h = await api(alamat($("tahun").value));
    let awal = h.data;
    if (!awal && $("jenis").value === "perubahan") {
      const murni = await api(alamat($("tahun").value, "", "murni"));
      if (!murni.final) { $("draf").disabled = $("drafBawah").disabled = true; return pesan("APBDes Perubahan dibuka setelah APBDes murni tahun ini difinalisasi."); }
      awal = structuredClone(murni.data);
    }
    versi = h.versi;
    if ($("jenis").value === "perubahan") {
      const m = await api(alamat($("tahun").value, "", "murni"));
      semula = m.data && normal(m.data);
    }
    d = normal(awal || awalData($("tahun").value));
    riwayat.length = 0;
    $("urung").hidden = true;
    final = h.final;
    berubah = false;
    aktif = null;
    cekCadangan();
    document.body.classList.remove("tanpa-data");
    gambar();
    pesan(final ? "Sudah final (terkunci). Hanya bisa diekspor." : "");
    if (!h.data && !final && $("jenis").value === "murni") cekTahunLalu(Number($("tahun").value));
  } catch (e) { pesan(e.message); }
}
let tahunLama = $("tahun").value, jenisLama = $("jenis").value;
$("tahun").onchange = $("jenis").onchange = () => {
  if (berubah && !confirm("Perubahan belum disimpan. Pindah?")) { $("tahun").value = tahunLama; $("jenis").value = jenisLama; return; }
  tahunLama = $("tahun").value;
  jenisLama = $("jenis").value;
  berubah = false;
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
  const baru = !versi; // belum ada draft di server
  $("status").dataset.keadaan = final ? "final" : berubah ? "belum" : baru ? "baru" : "aman";
  $("status").textContent = !d ? "" : final ? "Final, terkunci" : berubah ? "● Belum disimpan" : baru ? "Belum ada draft" : "Tersimpan";
  if (kabar && berubah) kabar = "";
  tampilBawah();
  if (!d || !kode) return;
  daftarMasalah();
  daftarKegiatan();
  ringkasanBidang();
  $("arsip").hidden = false;
  cadangkan();
  const fokus = document.activeElement?.dataset?.a;
  const wb = buatExcel(ExcelJS, d, judulTahun(), kode, semula);
  const urut = Object.keys(SUMBER).flatMap((k) => d.sheets.filter((s) => s.sumber === k));
  const akhir = wb.worksheets.length - 1, no = aktif === "rekap" ? akhir : urut.indexOf(aktif) + 1;
  const ws = wb.worksheets[no];
  $("tab").replaceChildren(...wb.worksheets.map((w, i) => {
    const t = tombol(w.name, () => { aktif = i === akhir ? "rekap" : urut[i - 1] || null; pratinjau(); });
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
function aturPratinjau(sembunyi) {
  document.body.classList.toggle("tanpa-pratinjau", sembunyi);
  $("lebar").textContent = sembunyi ? "Tampilkan pratinjau" : "Sembunyikan pratinjau";
  try { localStorage.setItem("apbdes_tanpa_pratinjau", sembunyi ? "1" : ""); } catch {}
}
$("lebar").onclick = () => aturPratinjau(!document.body.classList.contains("tanpa-pratinjau"));
try { aturPratinjau(localStorage.getItem("apbdes_tanpa_pratinjau") === "1"); } catch {}

// Cetak rekap (bisa disimpan sebagai PDF dari dialog cetak)
$("cetak").onclick = () => {
  if (!d) return;
  const t = d.ttd, kepala = ["Uraian", ...(semula ? ["Semula (Rp)", "Menjadi (Rp)", "Selisih (Rp)"] : ["Jumlah (Rp)"])];
  const baris = rekap(d, kode, semula).map((b) => el("tr", [el("td", b.uraian), ...b.angka.map((v) => el("td", b.kosong ? "" : v < 0 ? `(${angka(-v)})` : angka(v), { className: "n" }))], { className: b.tebal ? "t" : "" }));
  const tanda = (atas, jabatan, nama) => el("div", [el("p", atas), el("p", jabatan), el("p", nama, { className: "nama" })]);
  $("lembarCetak").replaceChildren(el("h2", `REKAPITULASI APBDES DESA MOTABANG T.A ${judulTahun()}`), ...(final ? [] : [el("p", "DRAFT, belum difinalisasi")]),
    el("table", [el("tr", kepala.map((k) => el("th", k))), ...baris]),
    el("div", [tanda("Menyetujui,", t.kiriJabatan, t.kiriNama), tanda(t.tempat, t.kananJabatan, t.kananNama)], { className: "ttd" }));
  window.print();
};

// Terbitkan ringkasan ke beranda: hanya setelah final dan atas persetujuan admin
async function muatPublik() {
  $("publik").hidden = true;
  if (!d || !final) return;
  const tahun = $("tahun").value, jenis = $("jenis").value;
  try {
    const h = await api(alamat(tahun, "/publik"));
    if ($("tahun").value !== tahun || $("jenis").value !== jenis || !h.ringkasan) return;
    const tampil = h.terbit === jenis;
    $("statusPublik").textContent = tampil ? "Sedang TAMPIL di beranda. Warga melihat persis tabel ini."
      : `Belum tampil${h.terbit ? ` (yang tampil sekarang: APBDes ${h.terbit})` : ""}. Jika diterbitkan, warga melihat persis tabel ini.`;
    $("isiPublik").replaceChildren(...h.ringkasan.baris.map((b) => el("tr", [el("td", b.uraian), el("td", b.jumlah === null ? "" : rp(b.jumlah))], { className: b.tebal ? "t" : "" })));
    $("terbit").textContent = tampil ? "Sembunyikan dari beranda" : "Tampilkan di beranda";
    $("terbit").onclick = async () => {
      if (!tampil && !confirm("Ringkasan ini akan bisa dilihat siapa saja. Sudah disetujui Sangadi?")) return;
      try { await api(alamat(tahun, "/publik"), "PUT", { terbit: !tampil }); muatPublik(); } catch (e) { pesan(e.message); }
    };
    $("publik").hidden = false;
  } catch (e) { pesan(e.message); }
}

// Panduan terbuka pada kunjungan pertama, setelah itu mengikuti pilihan terakhir
try { $("panduan").open = localStorage.getItem("apbdes_panduan") !== "tutup"; } catch {}
$("panduan").ontoggle = () => { try { localStorage.setItem("apbdes_panduan", $("panduan").open ? "buka" : "tutup"); } catch {} };

muat();
