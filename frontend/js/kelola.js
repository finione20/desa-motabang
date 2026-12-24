const API = ["localhost", "127.0.0.1"].includes(location.hostname) ? "http://localhost:3000/api" : "/api";
const $ = (id) => document.getElementById(id);
let user = null;
let editId = null;
let semua = [];

// jenis: [nama menu, label judul, label isi, label info, tipe info]
const BAGIAN = {
  pengumuman: ["Pengumuman", "Judul", "Isi"],
  berita: ["Berita", "Judul", "Isi berita"],
  agenda: ["Agenda kegiatan", "Nama kegiatan", "Tempat dan keterangan", "Tanggal", "date"],
  banner: ["Banner beranda", "Judul besar", "Teks di bawah judul"],
  idm: ["Indeks Desa", "Tahun (mis. 2026)", "Satu baris per dimensi: Sosial: 73/85. Boleh tambah baris Sumber: ...", "Status (mis. Desa Mandiri)", "text"],
  menu: ["Menu Jelajahi Desa", "Nama menu", "Ikon (satu emoji)", "Tujuan: #profil atau https://...", "text"],
  sambutan: ["Sambutan Sangadi", "Nama Sangadi", "Teks sambutan"],
  statistik: ["Angka penduduk tambahan", "Nama (mis. Penduduk Sementara)", "Catatan (tidak ditampilkan)", "Jumlah", "number"],
  wisata: ["Wisata desa", "Nama tempat", "Keterangan"],
  jam: ["Jam pelayanan dan hari libur", "Judul (mis. Jam Pelayanan)", "Hari libur, satu per baris: 2027-01-01 Tahun Baru", "Jam buka (mis. 08:00-15:00)", "text"],
  profil: ["Profil desa", "Nama Sangadi (keterangan foto)", "Profil singkat"],
  sejarah: ["Sejarah desa", "Judul", "Cerita sejarah"],
  visimisi: ["Visi dan misi", "Judul", "Visi dan misi"],
  perangkat: ["Perangkat desa", "Nama", "Jabatan"],
  lembaga: ["Lembaga desa", "Nama lembaga", "Ketua dan keterangan"],
  potensi: ["Potensi dan UMKM", "Nama usaha atau potensi", "Keterangan", "Nomor kontak", "text"],
  apbdes: ["APBDes", "Uraian anggaran", "Keterangan", "Jumlah (Rp)", "number"],
  layanan: ["Layanan surat", "Nama surat", "Keterangan", "Syarat", "text"],
  unduhan: ["Unduhan dokumen", "Nama dokumen", "Keterangan", "Tautan (https://)", "url"],
  galeri: ["Galeri", "Judul foto", "Keterangan"],
  kontak: ["Kontak dan jam layanan", "Nama kantor", "Alamat, telepon, email, jam layanan"],
  sosial: ["Media sosial", "Nama (mis. Instagram)", "Catatan (tidak ditampilkan)", "Tautan (https://)", "url"],
};
try { user = JSON.parse(localStorage.getItem("userLogin")); } catch {}
if (!user?.token) location.replace("login.html");
let tema = null;
try { tema = localStorage.getItem("desa_motabang_theme"); } catch {}
document.documentElement.dataset.theme = tema || (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");

async function api(path, method = "GET", body, dasar = "/konten") {
  const res = await fetch(`${API}${dasar}${path}`, {
    method,
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${user.token}` },
    body: body && JSON.stringify(body),
  });
  if (res.status === 401) {
    localStorage.removeItem("userLogin");
    location.replace("login.html");
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.message || "Gagal terhubung ke server");
  // Tab beranda yang sedang terbuka ikut memuat ulang
  if (method !== "GET") new BroadcastChannel("konten").postMessage("ubah");
  return data;
}

// Perkecil gambar agar hemat database
async function kecilkan(file) {
  const img = await createImageBitmap(file);
  const skala = Math.min(1, 1200 / Math.max(img.width, img.height));
  const canvas = document.createElement("canvas");
  canvas.width = img.width * skala;
  canvas.height = img.height * skala;
  canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/jpeg", 0.75);
}

// Pengelompokan menu
const KELOMPOK = {
  "Beranda": ["banner", "sambutan", "menu"],
  "Informasi": ["pengumuman", "berita", "agenda", "galeri"],
  "Profil desa": ["profil", "sejarah", "visimisi", "perangkat", "lembaga"],
  "Layanan": ["layanan", "unduhan", "jam"],
  "Potensi": ["wisata", "potensi"],
  "Data desa": ["anggaran", "apbdes", "statistik", "idm"],
  "Kontak": ["kontak", "sosial"],
};
const SATU = ["banner", "sambutan", "profil", "jam", "kontak"]; // beranda hanya memakai yang terbaru
const TANPA_GAMBAR = ["menu", "layanan", "jam", "statistik", "idm", "apbdes", "kontak", "sosial"];
BAGIAN.apbdes[0] = "Rincian APBDes manual";
const namaMenu = (k) => (k === "anggaran" ? "APBDes" : BAGIAN[k][0]);
let aktif = "pengumuman";
let kotor = false;

// Rincian manual hanya muncul kalau memang pernah diisi
const isiKelompok = (daftar) => daftar.filter((k) => k !== "apbdes" || semua.some((r) => r.jenis === "apbdes"));

function gambarMenu() {
  const menu = [], pilihan = [];
  Object.entries(KELOMPOK).forEach(([judul, daftar]) => {
    menu.push(Object.assign(document.createElement("h2"), { textContent: judul }));
    const grup = Object.assign(document.createElement("optgroup"), { label: judul });
    isiKelompok(daftar).forEach((k) => {
      const b = tombol(namaMenu(k), () => buka(k));
      const jumlah = semua.filter((r) => r.jenis === k).length;
      if (jumlah) b.append(Object.assign(document.createElement("span"), { textContent: jumlah }));
      b.setAttribute("aria-current", k === aktif);
      menu.push(b);
      grup.append(new Option(namaMenu(k), k));
    });
    pilihan.push(grup);
  });
  $("menu").replaceChildren(...menu);
  $("jenis").replaceChildren(...pilihan);
  $("jenis").value = aktif;
}

const bolehTinggalkan = () => !kotor || confirm("Perubahan belum disimpan. Tinggalkan?");

// Tampilan: "daftar", "form", atau "anggaran"
function tampil(mana) {
  $("tampilDaftar").hidden = mana !== "daftar";
  $("form").hidden = mana !== "form";
  $("tampilAnggaran").hidden = mana !== "anggaran";
  $("tambah").hidden = mana !== "daftar";
}

function buka(k) {
  if (!bolehTinggalkan()) return ($("jenis").value = aktif);
  aktif = k;
  kotor = false;
  $("cari").value = "";
  $("saring").value = "";
  $("pesan").textContent = "";
  $("namaBagian").textContent = namaMenu(k);
  $("mode").textContent = k === "anggaran" ? "Angka diambil otomatis dari Kertas Kerja APBDes."
    : SATU.includes(k) ? "Beranda hanya memakai isi terbaru yang ditayangkan." : "";
  gambarMenu();
  if (k === "anggaran") { tampil("anggaran"); muatAnggaran(); }
  else { tampil("daftar"); gambarDaftar(); }
}

function bukaForm(row) {
  $("form").reset();
  editId = row?.id ?? null;
  const [, judul, isi, info, tipe] = BAGIAN[aktif];
  $("lJudul").textContent = judul;
  $("lIsi").textContent = isi;
  $("lInfo").textContent = info || "";
  $("info").type = tipe || "text";
  $("info").hidden = $("lInfo").hidden = !info;
  $("gambar").hidden = $("lGambar").hidden = TANPA_GAMBAR.includes(aktif);
  if (row) {
    ["judul", "isi", "info"].forEach((k) => ($(k).value = row[k]));
    $("tayang").checked = row.tayang;
  }
  $("judulForm").textContent = row ? "Ubah isi" : "Isi baru";
  $("simpan").textContent = row ? "Simpan perubahan" : "Simpan";
  $("pesan").textContent = "";
  kotor = false;
  tampil("form");
  scrollTo(0, 0);
}

function tutupForm() {
  kotor = false;
  editId = null;
  tampil("daftar");
  gambarDaftar();
}

function gambarDaftar() {
  const q = $("cari").value.trim().toLowerCase(), status = $("saring").value;
  const milik = semua.filter((r) => r.jenis === aktif);
  const rows = milik.filter((r) => (!status || String(r.tayang) === status) && `${r.judul} ${r.isi}`.toLowerCase().includes(q));
  $("daftar").replaceChildren(...rows.map((row) => {
    const li = document.createElement("li");
    const foto = document.createElement(row.ada_gambar && row.tayang ? "img" : "div");
    if (foto.tagName === "IMG") {
      foto.src = `${API}/konten/gambar/${row.id}`;
      foto.alt = "";
    } else foto.className = "kosong";
    const teks = document.createElement("div");
    teks.append(
      Object.assign(document.createElement("strong"), { textContent: row.judul }),
      Object.assign(document.createElement("small"), {
        textContent: row.tayang ? "Tayang" : "Disembunyikan",
        className: row.tayang ? "lencana tayang" : "lencana",
      })
    );
    const baris = Object.assign(document.createElement("div"), { className: "baris" });
    baris.append(
      tombol("Ubah", () => bukaForm(row)),
      tombol("Hapus", async () => {
        if (!confirm(`Hapus "${row.judul}"?`)) return;
        try {
          await api(`/${row.id}`, "DELETE");
          await muat();
        } catch (e) { $("pesan").textContent = e.message; }
      })
    );
    li.append(foto, teks, baris);
    return li;
  }));
  if (!rows.length) {
    $("daftar").append(Object.assign(document.createElement("li"), {
      className: "kosongan",
      textContent: milik.length ? "Tidak ada yang cocok dengan pencarian." : "Belum ada isi. Tekan Tambah untuk membuatnya.",
    }));
  }
}

// APBDes: hanya mengatur tampil/sembunyi, angkanya tidak bisa diubah di sini
async function muatAnggaran() {
  const tahun = $("tahun").value, jenis = $("versi").value;
  const alamat = `/${tahun}/publik?jenis=${jenis}`;
  const minta = (method, body) => api(alamat, method, body, "/apbdes");
  $("terbit").hidden = true;
  $("isiPublik").replaceChildren();
  $("statusPublik").textContent = "Memuat...";
  try {
    const h = await minta();
    if (tahun !== $("tahun").value || jenis !== $("versi").value) return;
    if (!h.ringkasan) return ($("statusPublik").textContent = `APBDes ${jenis} ${tahun} belum difinalisasi di Kertas Kerja.`);
    const aktifTampil = h.terbit === jenis;
    $("statusPublik").textContent = aktifTampil ? "Sedang tampil di beranda."
      : `Belum tampil${h.terbit ? ` (yang tampil: APBDes ${h.terbit})` : ""}.`;
    h.ringkasan.baris.forEach((b) => {
      const tr = $("isiPublik").insertRow();
      if (b.tebal) tr.className = "t";
      tr.insertCell().textContent = b.uraian;
      tr.insertCell().textContent = b.jumlah === null ? "" : `Rp ${Number(b.jumlah).toLocaleString("id-ID")}`;
    });
    $("terbit").textContent = aktifTampil ? "Sembunyikan dari beranda" : "Tampilkan di beranda";
    $("terbit").hidden = false;
    $("terbit").onclick = async () => {
      if (!confirm(`${$("terbit").textContent}: APBDes ${jenis} ${tahun}?`)) return;
      $("terbit").disabled = true;
      try { await minta("PUT", { terbit: !aktifTampil }); await muatAnggaran(); }
      catch (e) { $("statusPublik").textContent = e.message; }
      finally { $("terbit").disabled = false; }
    };
  } catch (e) {
    $("statusPublik").textContent = e.message;
  }
}

async function isiForm() {
  const file = $("gambar").files[0];
  return {
    jenis: aktif,
    judul: $("judul").value,
    isi: $("isi").value,
    info: $("info").hidden ? "" : $("info").value,
    tayang: $("tayang").checked,
    gambar: file ? await kecilkan(file) : null,
  };
}

// Pratinjau: beranda asli + isian yang belum disimpan
$("lihat").onclick = async () => {
  try {
    const draf = await isiForm();
    const lama = semua.find((r) => r.id === editId);
    const baru = { ...draf, id: editId, ada_gambar: Boolean(draf.gambar || lama?.ada_gambar) };
    const rows = lama ? semua.map((r) => (r.id === editId ? baru : r)) : [baru, ...semua];
    const frame = $("pratinjau");
    $("layar").showModal();
    frame.onload = () =>
      frame.contentWindow.postMessage({ rows: rows.filter((r) => r.tayang), fokus: draf.jenis }, location.origin);
    frame.src = `index.html?pratinjau&t=${Date.now()}`;
  } catch (e) {
    $("pesan").textContent = e.message;
  }
};

function tombol(teks, aksi) {
  const b = document.createElement("button");
  b.type = "button";
  b.textContent = teks;
  b.onclick = aksi;
  return b;
}

async function muat() {
  semua = await api("/semua");
  gambarMenu();
  if (aktif !== "anggaran") gambarDaftar();
}

$("tutup").onclick = () => $("layar").close();
document.querySelectorAll("[data-lebar]").forEach((b) => {
  b.onclick = () => ($("pratinjau").style.width = b.dataset.lebar);
});
$("tambah").onclick = () => bukaForm();
$("batal").onclick = () => { if (bolehTinggalkan()) tutupForm(); };
$("form").oninput = () => (kotor = true);
addEventListener("beforeunload", (e) => { if (kotor) e.preventDefault(); });
$("jenis").onchange = () => buka($("jenis").value);
$("cari").oninput = $("saring").onchange = gambarDaftar;
$("tahun").value = new Date().getFullYear() + 1;
$("tahun").onchange = $("versi").onchange = muatAnggaran;
$("form").onsubmit = async (event) => {
  event.preventDefault();
  $("simpan").disabled = true;
  try {
    await api(editId ? `/${editId}` : "", editId ? "PUT" : "POST", await isiForm());
    tutupForm();
    $("pesan").textContent = "Tersimpan.";
    await muat();
  } catch (e) {
    $("pesan").textContent = e.message;
  } finally {
    $("simpan").disabled = false;
  }
};
buka(aktif);
muat().catch((e) => ($("pesan").textContent = e.message));
