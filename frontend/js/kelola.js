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

async function api(path, method = "GET", body) {
  const res = await fetch(`${API}/konten${path}`, {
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

function aturLabel() {
  const [, judul, isi, info, tipe] = BAGIAN[$("jenis").value];
  $("lJudul").textContent = judul;
  $("lIsi").textContent = isi;
  $("lInfo").textContent = info || "";
  $("info").type = tipe || "text";
  $("info").hidden = $("lInfo").hidden = !info;
}
$("jenis").replaceChildren(...Object.entries(BAGIAN).map(([k, v]) => new Option(v[0], k)));

// Menu samping (desktop) / geser (HP)
function gambarMenu() {
  const aktif = $("jenis").value;
  $("menu").replaceChildren(...Object.entries(BAGIAN).map(([kunci, v]) => {
    const b = tombol(v[0], () => {
      $("jenis").value = kunci;
      kosongkan();
    });
    const jumlah = semua.filter((r) => r.jenis === kunci).length;
    if (jumlah) b.append(Object.assign(document.createElement("span"), { textContent: jumlah }));
    b.setAttribute("aria-current", kunci === aktif);
    return b;
  }));
  $("namaBagian").textContent = BAGIAN[aktif][0];
  $("mode").textContent = editId ? "Mengubah isi yang sudah tersimpan" : "Tambah isi baru";
}

function gambarDaftar() {
  const rows = semua.filter((r) => r.jenis === $("jenis").value);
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
        textContent: row.tayang ? "Tampil di website" : "Disembunyikan",
        className: "redup",
      })
    );
    const baris = Object.assign(document.createElement("div"), { className: "baris" });
    baris.append(
      tombol("Ubah", () => {
        kosongkan();
        editId = row.id;
        ["judul", "isi", "info"].forEach((k) => ($(k).value = row[k]));
        $("tayang").checked = row.tayang;
        $("simpan").textContent = "Simpan perubahan";
        gambarMenu();
        $("form").scrollIntoView();
      }),
      tombol("Hapus", async () => {
        if (!confirm(`Hapus "${row.judul}"?`)) return;
        try {
          await api(`/${row.id}`, "DELETE");
          if (editId === row.id) kosongkan();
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
      textContent: "Belum ada isi di bagian ini. Isi formulirnya lalu tekan Simpan.",
    }));
  }
}

async function isiForm() {
  const file = $("gambar").files[0];
  return {
    jenis: $("jenis").value,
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

function kosongkan() {
  const jenis = $("jenis").value;
  $("form").reset();
  $("jenis").value = jenis;
  editId = null;
  $("simpan").textContent = "Simpan";
  $("pesan").textContent = "";
  aturLabel();
  gambarMenu();
  gambarDaftar();
}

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
  gambarDaftar();
}

$("tutup").onclick = () => $("layar").close();
document.querySelectorAll("[data-lebar]").forEach((b) => {
  b.onclick = () => ($("pratinjau").style.width = b.dataset.lebar);
});
$("batal").onclick = kosongkan;
$("form").onsubmit = async (event) => {
  event.preventDefault();
  $("simpan").disabled = true;
  try {
    await api(editId ? `/${editId}` : "", editId ? "PUT" : "POST", await isiForm());
    kosongkan();
    $("pesan").textContent = "Tersimpan.";
    await muat();
  } catch (e) {
    $("pesan").textContent = e.message;
  } finally {
    $("simpan").disabled = false;
  }
};
gambarMenu();
muat().catch((e) => ($("pesan").textContent = e.message));
