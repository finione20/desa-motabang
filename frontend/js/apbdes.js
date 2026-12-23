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
  pagu: { ADD: "", DD: "", DBH: "", SA: "", SD: "" }, sheets: [],
  hitung: [["Perhitungan 20% Dana Desa", "DD", 20], ["Perhitungan 3% Dana Desa", "DD", 3], ["Perhitungan 15% Dana Desa", "DD", 15],
    ["Siltap, tunj., ops dan tunj. BPD", "TOTAL", 30], ["Lainnya", "TOTAL", 70]].map(([ket, dasar, persen]) => ({ ket, dasar, persen })),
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
const panel = (judul, anak, kelas = "") => el("details", [el("summary", judul), ...anak], { className: `panel ${kelas}`, open: true });
const paguLengkap = () => Object.values(d.pagu).every((v) => v !== "");

let perbarui = [];
const ringkas = () => perbarui.forEach((f) => f());
const hidup = (fn) => { const s = el("strong"); perbarui.push(() => (s.textContent = fn())); return s; };

function gambar() {
  const buka = [...$("isi").querySelectorAll("details")].map((x) => x.open);
  perbarui = [];
  const nama = { ADD: "Pagu ADD", DD: "Pagu Dana Desa", DBH: "Pagu DBH", SA: "SILPA ADD", SD: "SILPA DD" };
  const bagian = [panel("1. Pagu anggaran (wajib, isi 0 bila tidak ada)", [
    el("div", Object.keys(SUMBER).map((k) => {
      const i = isian(d.pagu, k, { type: "number", min: 0 });
      i.onchange = gambar;
      return el("div", [label(nama[k], i), el("small", [hidup(() => {
        const pakai = d.sheets.filter((s) => s.sumber === k).reduce((a, s) => a + jumlahSheet(s), 0);
        return `Terpakai ${rp(pakai)} | Lebih/kurang ${rp((Number(d.pagu[k]) || 0) - pakai)}`;
      })])], { className: k });
    }), { className: "grid" }),
    el("p", ["Total pendapatan: ", hidup(() => rp(totalPagu(d)))]),
    el("h3", "Hitung-hitungan (masuk ke sheet Pagu)"),
    ...d.hitung.map((h, n) => el("div", [isian(h, "ket", { placeholder: "Ini hitungan apa" }),
      pilihan([...Object.entries(SUMBER).map(([k, v]) => [k, v[0]]), ["TOTAL", "Total pendapatan"]], h.dasar, (v) => { h.dasar = v; ringkas(); }),
      isian(h, "persen", { type: "number", placeholder: "%" }), hidup(() => rp(dasarNilai(d, h.dasar) * (Number(h.persen) || 0) / 100)),
      tombol("Hapus", () => { d.hitung.splice(n, 1); berubah = true; gambar(); })], { className: "grid" })),
    tombol("+ Tambah hitungan", () => { d.hitung.push({ ket: "", dasar: "TOTAL", persen: 0 }); gambar(); }),
  ])];

  if (!paguLengkap()) bagian.push(el("p", "Isi kelima pagu dulu untuk membuka kertas kerja.", { className: "panel" }));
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
  $("isi").querySelectorAll("details").forEach((x, i) => (x.open = buka[i] ?? true));
  $("isi").disabled = final;
  $("draf").disabled = $("final").disabled = final;
  ringkas();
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
        el("tr", ["Kode belanja", "Uraian", "Volume", "Satuan", "Harga satuan", "Jumlah", ""].map((t) => el("th", t))),
        ...s.baris.map((r, m) => el("tr", [pilihan(rek, r.rek, (v) => (r.rek = v), "Pilih kode"), isian(r, "uraian"),
          isian(r, "vol", { type: "number", size: 5 }), isian(r, "sat", { size: 8 }), isian(r, "harga", { type: "number" }),
          hidup(() => rp((Number(r.vol) || 0) * (Number(r.harga) || 0))),
          tombol("Hapus", () => { s.baris.splice(m, 1); berubah = true; gambar(); })].map((c) => el("td", c)))),
      ]), { className: "gulir" }),
      tombol("+ Tambah baris belanja", () => { s.baris.push({ rek: "", uraian: "", vol: "", sat: "", harga: "" }); berubah = true; gambar(); })];
  const luar = el("input", [], { type: "checkbox", checked: s.luar, onchange: () => { s.luar = luar.checked; berubah = true; gambar(); } });
  const judul = el("span", [hidup(() => `${s.nama || "Kegiatan baru"} (${SUMBER[s.sumber][0]}) ${rp(jumlahSheet(s))}`)]);
  return panel(judul, [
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
    tombol("Hapus kegiatan ini", () => { if (confirm("Hapus kegiatan ini?")) { d.sheets.splice(n, 1); berubah = true; gambar(); } }),
  ], s.sumber);
}

function kurang() {
  if (!paguLengkap()) return "Pagu belum lengkap.";
  const s = d.sheets.find((s) => !s.nama || !s.kegiatan || (!s.luar && s.baris.some((b) => !b.rek)));
  return s ? `Lengkapi nama, kegiatan, dan kode belanja pada "${s.nama || "kegiatan tanpa nama"}".` : "";
}

async function simpan(kunci) {
  if (kunci && kurang()) return pesan(kurang());
  if (kunci && !confirm("Setelah finalisasi, kertas kerja tidak bisa diubah. Lanjutkan?")) return;
  try {
    await api(`/apbdes/${$("tahun").value}`, "PUT", { data: d, final: kunci });
    berubah = false;
    final = kunci;
    gambar();
    pesan(kunci ? "Difinalisasi dan dikunci." : "Draft tersimpan.");
  } catch (e) { pesan(e.message); }
}
$("draf").onclick = () => simpan(false);
$("final").onclick = () => simpan(true);
$("ekspor").onclick = async () => {
  if (kurang()) return pesan(kurang());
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
  try {
    kode ||= await api("/apbdes/kode");
    const h = await api(`/apbdes/${$("tahun").value}`);
    d = h.data || awalData();
    final = h.final;
    berubah = false;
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
muat();
