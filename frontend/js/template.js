const API = ["localhost", "127.0.0.1"].includes(location.hostname) ? "http://localhost:3000/api" : "/api";
const $ = (id) => document.getElementById(id);
const el = (tag, teks = "", kelas = "") => Object.assign(document.createElement(tag), { textContent: teks, className: kelas });
let user = null;
try { user = JSON.parse(localStorage.getItem("userLogin")); } catch {}
if (!user?.token) location.replace("login.html");
document.documentElement.dataset.theme = localStorage.getItem("desa_motabang_theme") || "light";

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
  if (!res.ok) {
    const info = await res.json().catch(() => ({}));
    throw new Error(info.message || `Server menolak permintaan (${res.status})`);
  }
  return res.json();
}


const JENIS = ["SKTM", "Domisili", "Usaha", "Kematian", "Kelahiran", "Pengantar", "Lainnya"];
const pesan = (t) => ($("pesan").textContent = t);
let draf = null;

async function muatDaftar() {
  const [rows, sembunyi] = await Promise.all([api("/template"), api("/template/sembunyi")]);
  const baris = (nama, teks, aksi) => {
    const d = el("div", "", "aksi"), b = el("button", teks);
    b.type = "button";
    b.onclick = () => aksi().then(muatDaftar).catch((e) => pesan(e.message));
    d.append(el("span", nama), b);
    return d;
  };
  $("daftar").replaceChildren(
    ...rows.map((r) => baris(r.nama, "Hapus", async () => {
      if (confirm(`Hapus template "${r.nama}"?`)) await api(`/template/${r.id}`, "DELETE");
    })),
    ...JENIS.map((n) => {
      const hilang = sembunyi.includes(n);
      return baris(`${n} (bawaan)${hilang ? " - dihapus" : ""}`, hilang ? "Kembalikan" : "Hapus",
        () => api("/template/sembunyi", "PUT", { nama: n, sembunyi: !hilang }));
    }));
}

$("berkas").onchange = async () => {
  const file = $("berkas").files[0];
  draf = null;
  $("temuan").replaceChildren();
  if (!file) return;
  if (file.size > 2e6) return pesan("File maksimal 2 MB.");
  try {
    const semua = deteksi(await bacaDocx(await JSZip.loadAsync(file)));
    $("namaTpl").value = file.name.replace(/\.docx$/i, "");
    const baris = semua.map((f) => {
      const awal = bawaanAtur(f);
      const kotak = el("fieldset");
      const pakai = Object.assign(document.createElement("input"), { type: "checkbox", checked: !/dikeluarkandi/.test(kunci(f.label)) });
      const cek = el("label", "", "cek");
      cek.append(pakai, `Jadikan isian: ${f.label}`);
      const isian = (teks, node) => { const l = el("label", teks); l.append(node); return l; };
      const label = Object.assign(document.createElement("input"), { value: awal.label });
      const bagian = Object.assign(document.createElement("input"), { value: awal.bagian, placeholder: "mis. Ayah, Ibu, Pelapor" });
      const sumber = document.createElement("select");
      sumber.append(new Option("Ketik manual", ""), ...SUMBER.map((x, i) => new Option(x, i)));
      sumber.value = awal.sumber;
      kotak.append(cek, isian("Nama kolom", label), isian("Bagian / milik siapa", bagian), isian("Ambil dari data warga", sumber));
      return { kotak, ambil: () => pakai.checked && { id: f.id, label: label.value.trim() || f.label, bagian: bagian.value.trim(), sumber: sumber.value === "" ? "" : Number(sumber.value) } };
    });
    draf = { file, baris };
    $("temuan").replaceChildren(el("p", semua.length ? "Periksa setiap isian, lalu simpan." : "Tidak ada isian terdeteksi. Tulis {Nama}, {NIK}, dan seterusnya di file Word.", "redup"),
      ...baris.map((b) => b.kotak));
    pesan("");
  } catch (e) { console.error(e); pesan("File tidak bisa dibaca. Pastikan formatnya .docx."); }
};

$("simpanTpl").onclick = async () => {
  const nama = $("namaTpl").value.trim();
  if (!draf || !nama) return pesan("Pilih file dan isi nama jenis surat dulu.");
  try {
    const rows = await api("/template");
    const lama = rows.find((r) => r.nama.toLowerCase() === nama.toLowerCase());
    if (lama && !confirm(`Template "${lama.nama}" sudah ada. Perbarui? Pilih Batal lalu ganti nama untuk menyimpan sebagai baru.`)) return;
    const data = await new Promise((ok) => {
      const r = new FileReader();
      r.onload = () => ok(r.result);
      r.readAsDataURL(draf.file);
    });
    await api("/template", "POST", { nama: lama?.nama || nama, file: data, kolom: draf.baris.map((b) => b.ambil()).filter(Boolean) });
    draf = null;
    $("berkas").value = $("namaTpl").value = "";
    $("temuan").replaceChildren();
    pesan("Template tersimpan.");
    await muatDaftar();
  } catch (e) { pesan(e.message); }
};

muatDaftar().catch((e) => pesan(e.message));
