const API = ["localhost", "127.0.0.1"].includes(location.hostname) ? "http://localhost:3000/api" : "/api";
const $ = (id) => document.getElementById(id);
let user = null;
try { user = JSON.parse(localStorage.getItem("userLogin")); } catch {}
if (!user?.token) location.replace("login.html");
document.documentElement.dataset.theme = localStorage.getItem("desa_motabang_theme") || "light";

const WARGA = ["Nama", "NIK", "Tempat/Tgl Lahir", "Jenis Kelamin", "Agama", "Status", "Pekerjaan", "Alamat"];
const PEMBUKA = "Yang bertanda tangan di bawah ini Sangadi Desa Motabang, Kecamatan Lolak, Kabupaten Bolaang Mongondow, menerangkan bahwa:";
const TUTUP = "Demikian surat keterangan ini dibuat dengan sebenarnya untuk dipergunakan sebagaimana mestinya.";
// [nama menu, judul, keterangan, isian tambahan]
const JENIS = [
  ["SKTM", "Surat Keterangan Tidak Mampu", "Nama tersebut di atas adalah benar warga Desa Motabang yang tergolong keluarga tidak mampu.", []],
  ["Domisili", "Surat Keterangan Domisili", "Nama tersebut di atas adalah benar berdomisili di Desa Motabang.", []],
  ["Usaha", "Surat Keterangan Usaha", "Nama tersebut di atas adalah benar memiliki usaha di Desa Motabang.", ["Nama Usaha", "Lokasi Usaha"]],
  ["Kematian", "Surat Keterangan Kematian", "Nama tersebut di atas adalah benar warga Desa Motabang yang telah meninggal dunia.", ["Tanggal Meninggal", "Tempat Meninggal", "Penyebab"]],
  ["Kelahiran", "Surat Keterangan Kelahiran", "Nama tersebut di atas adalah benar lahir dari orang tua warga Desa Motabang.", ["Nama Ayah", "Nama Ibu"]],
  ["Pengantar", "Surat Pengantar", "Nama tersebut di atas adalah benar warga Desa Motabang dan diberikan pengantar keperluan di bawah.", []],
  ["Lainnya", "Surat Keterangan", "Nama tersebut di atas adalah benar warga Desa Motabang.", []],
];

let aset = null;
let template = null;
const tglPanjang = (v) => v ? new Date(v).toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" }) : "";

let tpl = null; // template upload yang sedang dipakai
let draf = null; // file yang sedang di-upload

const kunci = (label) => label.toLowerCase().replace(/[^a-z]/g, "");
const ALIAS = { nama: 0, namalengkap: 0, nik: 1, nonik: 1, tempattgllahir: 2, tempattanggallahir: 2, ttl: 2,
  jeniskelamin: 3, agama: 4, status: 5, statusperkawinan: 5, pekerjaan: 6, alamat: 7 };

function kotak(label, nilai = "") {
  const l = Object.assign(document.createElement("label"), { textContent: label });
  const i = document.createElement(/ketlain/.test(kunci(label)) ? "textarea" : "input");
  i.value = nilai;
  i.dataset.label = label;
  l.append(i);
  return l;
}

const isian = () => [...$("isian").querySelectorAll("[data-label]")];

function buatIsian() {
  const lama = Object.fromEntries(isian().map((i) => [i.dataset.label, i.value]));
  ["bawaan1", "bawaan2", "bawaan3"].forEach((n) => ($(n).hidden = Boolean(tpl)));
  if (tpl) {
    const label = [...new Set(tpl.semua.filter((f) => tpl.kolom.includes(f.id)).map((f) => f.label))];
    $("isian").replaceChildren(...label.map((x) => {
      const awal = tpl.semua.find((f) => f.label === x);
      const nilai = /dikeluarkandi/.test(kunci(x)) ? awal.contoh
        : /^(padatanggal|tanggal|tanggalsurat)$/.test(kunci(x)) ? tglPanjang(new Date()) : "";
      return kotak(x, nilai);
    }));
    return;
  }
  const j = JENIS[$("jenis").value];
  $("isian").replaceChildren(...[...WARGA, ...j[3]].map((x) => kotak(x, lama[x])));
  $("judul").value = j[1];
  $("pembuka").value = PEMBUKA;
  $("keterangan").value = j[2];
  $("penutup").value = TUTUP;
}

function ambil() {
  return {
    judul: $("judul").value, nomor: $("nomor").value.trim(), tanggal: tglPanjang($("tanggal").value),
    pembuka: $("pembuka").value, keterangan: $("keterangan").value, keperluan: $("keperluan").value.trim(),
    ketLain: $("ketLain").value.split("\n").map((x) => x.trim()).filter(Boolean),
    penutup: $("penutup").value, sangadi: $("sangadi").value,
    data: isian().filter((i) => i.value.trim()).map((i) => [i.dataset.label, i.value.trim()]),
  };
}

async function buatFile() {
  const zip = await JSZip.loadAsync(tpl ? tpl.buffer : template);
  const tanda = $("digital").checked ? aset : null;
  if (tpl) {
    const nilai = Object.fromEntries(isian().map((i) => [i.dataset.label,
      /ketlain/.test(kunci(i.dataset.label)) ? i.value.split("\n").filter(Boolean).map((x, n) => `${String.fromCharCode(97 + n)}. ${x}`).join("  ") : i.value]));
    await isiUpload(zip, tpl.kolom, nilai, tanda);
  } else await isiTemplate(zip, ambil(), tanda);
  return zip.generateAsync({ type: "blob", compression: "DEFLATE",
    mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" });
}

// Pratinjau = file Word yang sama dengan yang akan diunduh
let tundaLihat;
function pratinjau() {
  clearTimeout(tundaLihat);
  tundaLihat = setTimeout(async () => {
    if (!template) return;
    try {
      await docx.renderAsync(await buatFile(), $("kertas"));
    } catch (e) { $("pesan").textContent = e.message; }
  }, 400);
}

async function api(path, method = "GET", body) {
  const res = await fetch(API + path, {
    method,
    headers: { Authorization: `Bearer ${user.token}`, "Content-Type": "application/json" },
    body: body && JSON.stringify(body),
  });
  if (res.status === 401) {
    localStorage.removeItem("userLogin");
    location.replace("login.html");
  }
  if (!res.ok) throw new Error("Gagal terhubung ke server");
  return res.json();
}

let tunda;
$("cari").oninput = () => {
  clearTimeout(tunda);
  tunda = setTimeout(async () => {
    const q = $("cari").value.trim();
    if (q.length < 3) return $("hasil").replaceChildren();
    try {
      const { data } = await api(`/penduduk?limit=8&search=${encodeURIComponent(q)}`);
      if (q !== $("cari").value.trim()) return;
      $("hasil").replaceChildren(...data.map((w) => {
        const b = el("button", `${w.nama} | ${w.nik || "-"} | ${w.dusun || "-"}`);
        b.type = "button";
        b.onclick = () => {
          const isi = [w.nama, w.nik, [w.tempat_lahir, tglPanjang(w.tanggal_lahir)].filter(Boolean).join(", "),
            w.jenis_kelamin, w.agama, w.status, w.pekerjaan, [w.alamat, w.dusun].filter(Boolean).join(", ")];
          isian().forEach((input) => {
            const n = tpl ? ALIAS[kunci(input.dataset.label)] : WARGA.indexOf(input.dataset.label);
            if (n >= 0) input.value = isi[n] || "";
          });
          $("hasil").replaceChildren();
          $("cari").value = "";
          pratinjau();
        };
        return b;
      }));
      if (!data.length) $("hasil").append(el("p", "Tidak ditemukan. Isi manual di bawah.", "redup"));
    } catch (e) { $("pesan").textContent = e.message; }
  }, 300);
};

$("form").onsubmit = async (event) => {
  event.preventDefault();
  if ($("digital").checked && !aset) return ($("pesan").textContent = "Tanda tangan digital belum tersedia.");
  $("unduh").disabled = true;
  try {
    const blob = await buatFile();
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `${tpl ? tpl.nama : $("judul").value} - ${isian().find((i) => kunci(i.dataset.label) === "nama")?.value || "surat"}`.replace(/[\\/:*?"<>|]/g, "-") + ".docx";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    $("pesan").textContent = "Surat sudah diunduh.";
  } catch (e) {
    console.error(e);
    $("pesan").textContent = e.message || "Surat gagal dibuat.";
  } finally {
    $("unduh").disabled = false;
  }
};

function awalTanggal() {
  $("tanggal").value = new Date().toLocaleDateString("en-CA");
}
async function muatDaftar(pilih) {
  const rows = await api("/template").catch(() => []);
  const lama = $("jenis").value;
  $("jenis").replaceChildren(...JENIS.map((j, i) => new Option(j[0], i)), ...rows.map((r) => new Option(`Template: ${r.nama}`, `t${r.id}`)));
  $("daftarNama").replaceChildren(...rows.map((r) => new Option(r.nama)));
  $("jenis").value = lama;
  if ($("jenis").selectedIndex < 0) $("jenis").value = 0;
  if (pilih) $("jenis").value = `t${rows.find((r) => r.nama === pilih)?.id}`;
}

async function pilihJenis() {
  const v = $("jenis").value;
  try {
    tpl = null;
    if (v.startsWith("t")) {
      const data = await api(`/template/${v.slice(1)}`);
      const buffer = await (await fetch(data.file)).arrayBuffer();
      tpl = { ...data, buffer, semua: deteksi(await bacaDocx(await JSZip.loadAsync(buffer))) };
    }
    buatIsian();
    pratinjau();
  } catch (e) { $("pesan").textContent = e.message; }
}
$("jenis").onchange = pilihJenis;

$("berkas").onchange = async () => {
  const file = $("berkas").files[0];
  draf = null;
  $("temuan").replaceChildren();
  if (!file) return;
  if (file.size > 2e6) return ($("pesan").textContent = "File maksimal 2 MB. Perkecil gambar di dalamnya.");
  try {
    const semua = deteksi(await bacaDocx(await JSZip.loadAsync(file)));
    draf = { file, semua };
    $("namaTpl").value ||= file.name.replace(/\.docx$/i, "");
    $("temuan").replaceChildren(el("p", semua.length
      ? "Centang bagian yang diisi setiap membuat surat. Yang tidak dicentang dibiarkan seperti di file."
      : "Tidak ada isian terdeteksi. Tulis {Nama}, {NIK}, dan seterusnya di file Word.", "redup"),
    ...semua.map((f) => {
      const l = el("label", "", "cek");
      const c = Object.assign(document.createElement("input"), { type: "checkbox", checked: !/dikeluarkandi/.test(kunci(f.label)), value: f.id });
      l.append(c, `${f.label}${f.contoh ? ` (sekarang: ${f.contoh})` : ""}`);
      return l;
    }));
  } catch { $("pesan").textContent = "File tidak bisa dibaca. Pastikan formatnya .docx."; }
};

$("simpanTpl").onclick = async () => {
  const nama = $("namaTpl").value.trim();
  if (!draf || !nama) return ($("pesan").textContent = "Pilih file dan isi nama template dulu.");
  if ([...$("daftarNama").options].some((o) => o.value === nama) && !confirm(`Template "${nama}" sudah ada. Perbarui?`)) return;
  try {
    const data = await new Promise((ok) => {
      const r = new FileReader();
      r.onload = () => ok(r.result);
      r.readAsDataURL(draf.file);
    });
    await api("/template", "POST", { nama, file: data, kolom: [...$("temuan").querySelectorAll("input:checked")].map((c) => c.value) });
    await muatDaftar(nama);
    await pilihJenis();
    $("unggah").open = false;
    $("pesan").textContent = "Template tersimpan.";
  } catch (e) { $("pesan").textContent = e.message; }
};

$("hapusTpl").onclick = async () => {
  if (!tpl || !confirm(`Hapus template "${tpl.nama}"?`)) return;
  try {
    await api(`/template/${$("jenis").value.slice(1)}`, "DELETE");
    await muatDaftar();
    await pilihJenis();
  } catch (e) { $("pesan").textContent = e.message; }
};

$("form").oninput = (e) => { if (!e.target.closest("#unggah")) pratinjau(); };
$("form").onreset = () => setTimeout(() => { $("jenis").value = 0; tpl = null; $("isian").replaceChildren(); buatIsian(); awalTanggal(); $("pesan").textContent = ""; pratinjau(); });
$("jenis").replaceChildren(...JENIS.map((j, i) => new Option(j[0], i)));
buatIsian();
muatDaftar();
awalTanggal();
pratinjau();

(async () => {
  try {
    const res = await fetch("assets/template-surat.docx");
    if (!res.ok) throw new Error("Template surat tidak ditemukan");
    template = await res.arrayBuffer();
    const hasil = await api("/aset");
    if (hasil.ttd && hasil.cap) aset = hasil;
    else $("pesan").textContent = "Tanda tangan digital belum dipasang di database.";
    pratinjau();
  } catch (e) { $("pesan").textContent = e.message; }
})();
