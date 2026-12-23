const API_URL = ["localhost", "127.0.0.1"].includes(location.hostname)
  ? "http://localhost:3000/api"
  : "/api";
const $ = (id) => document.getElementById(id);

$("year").textContent = new Date().getFullYear();

// Mode gelap/terang
let saved = null;
try { saved = localStorage.getItem("desa_motabang_theme"); } catch {}
let dark = saved ? saved === "dark" : matchMedia("(prefers-color-scheme: dark)").matches;
function applyTheme() {
  document.documentElement.dataset.theme = dark ? "dark" : "light";
  $("theme").setAttribute("aria-label", dark ? "Mode terang" : "Mode gelap");
}
$("theme").onclick = () => {
  dark = !dark;
  applyTheme();
  try { localStorage.setItem("desa_motabang_theme", dark ? "dark" : "light"); } catch {}
};
applyTheme();

// Menu HP
function setMenu(open) {
  $("nav").classList.toggle("open", open);
  $("menu").setAttribute("aria-expanded", open);
}
$("menu").onclick = () => setMenu(!$("nav").classList.contains("open"));
$("nav").onclick = (e) => { if (e.target.tagName === "A") setMenu(false); };

// Pencarian layanan
$("cari").oninput = (e) => {
  const q = e.target.value.trim().toLowerCase();
  let found = 0;
  document.querySelectorAll(".service").forEach((s) => {
    s.hidden = !s.textContent.toLowerCase().includes(q);
    if (!s.hidden) found++;
  });
  $("kosong").hidden = found > 0;
};

// Status kantor, selalu dihitung dalam WITA
const wita = new Date(new Date().toLocaleString("en-US", { timeZone: "Asia/Makassar" }));
const day = wita.getDay();
const hour = wita.getHours();
const open = day !== 0 && hour >= 8 && hour < (day === 6 ? 12 : 16);
$("buka").textContent = open ? "Kantor sedang buka." : "Kantor sedang tutup.";

// Statistik penduduk
async function loadStats() {
  try {
    const res = await fetch(`${API_URL}/penduduk/stats`, { signal: AbortSignal.timeout(10000) });
    if (!res.ok) throw new Error(res.status);
    const data = await res.json();
    ["total", "laki", "perempuan", "keluarga"].forEach((key) => {
      $(key).textContent = Number(data[key] || 0).toLocaleString("id-ID");
    });
  } catch (error) {
    console.error("Gagal memuat statistik:", error);
    $("statsStatus").textContent = "Data penduduk belum dapat dimuat.";
  }
}
loadStats();

// Konten dari menu Kelola Website (textContent = aman dari XSS)
function elemen(tag, teks, kelas) {
  const el = document.createElement(tag);
  el.textContent = teks || "";
  if (kelas) el.className = kelas;
  return el;
}

const urlGambar = (row) => row.gambar || `${API_URL}/konten/gambar/${row.id}`;
const rupiah = (n) => `Rp ${Number(n || 0).toLocaleString("id-ID")}`;

function kartu(row) {
  const el = document.createElement("article");
  if (row.ada_gambar) {
    const img = document.createElement("img");
    img.src = urlGambar(row);
    img.alt = row.judul;
    img.loading = "lazy";
    el.append(img);
  }
  el.append(elemen("h3", row.judul));
  if (row.jenis === "agenda" && row.info) {
    const tgl = new Date(row.info).toLocaleDateString("id-ID", { dateStyle: "full", timeZone: "UTC" });
    el.append(elemen("strong", tgl));
  }
  if (row.jenis === "apbdes") el.append(elemen("strong", rupiah(row.info)));
  if ((row.isi || "").length > 220) {
    const d = document.createElement("details");
    d.append(elemen("summary", "Baca selengkapnya"), elemen("p", row.isi));
    el.append(elemen("p", `${row.isi.slice(0, 160)}...`), d);
  } else el.append(elemen("p", row.isi));
  if (row.jenis === "potensi" && row.info) el.append(elemen("p", `Kontak: ${row.info}`));
  if (row.jenis === "unduhan" && /^https:\/\//i.test(row.info)) {
    const a = elemen("a", "Unduh dokumen");
    a.href = row.info;
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    el.append(a);
  }
  return el;
}

// Ambil bagian yang sudah ada, atau buat baru beserta menunya
function bagian(id, judul) {
  let sec = $(id);
  if (!sec) {
    sec = elemen("section");
    sec.id = id;
    const wrap = elemen("div", "", "wrap");
    wrap.append(elemen("h2", judul), elemen("div", "", "kartu"));
    sec.append(wrap);
    $("layanan").before(sec);
  }
  sec.hidden = false;
  if (!document.querySelector(`#nav a[href="#${id}"]`)) {
    const a = elemen("a", judul);
    a.href = `#${id}`;
    document.querySelector("#nav a[href='#kontak']").before(a);
  }
  return sec.querySelector(".kartu");
}

function tampilkan(rows) {
  const pilih = (jenis) => rows.filter((r) => r.jenis === jenis);

  [
    ["sejarah", "Sejarah Desa"], ["visimisi", "Visi dan Misi"], ["perangkat", "Perangkat Desa"],
    ["lembaga", "Lembaga Desa"], ["agenda", "Agenda"], ["berita", "Berita Desa"],
    ["potensi", "Potensi dan UMKM"], ["apbdes", "APBDes"], ["galeri", "Galeri"], ["unduhan", "Unduhan"],
  ].forEach(([jenis, judul]) => {
    let data = pilih(jenis);
    if (!data.length) return;
    if (jenis === "agenda") data = [...data].sort((a, b) => a.info.localeCompare(b.info));
    bagian(jenis, judul).replaceChildren(...data.map(kartu));
  });

  const umum = pilih("pengumuman");
  if (umum.length) {
    const daftar = elemen("div", "", "kartu");
    daftar.append(...umum.map(kartu));
    document.querySelector("#pengumuman .note")?.replaceWith(daftar);
  }

  // Kalau ada isinya, menggantikan daftar layanan bawaan
  const layanan = pilih("layanan");
  if (layanan.length) {
    document.querySelector(".services").replaceChildren(...layanan.map((row) => {
      const d = elemen("details", "", "service");
      const s = elemen("summary");
      s.append(elemen("h3", row.judul), elemen("p", row.isi));
      d.append(s, elemen("p", `Syarat: ${row.info}`));
      return d;
    }));
  }

  const banner = pilih("banner")[0];
  if (banner) {
    const hero = $("beranda");
    hero.querySelector("h1").textContent = banner.judul;
    if (banner.isi) hero.querySelector("p").textContent = banner.isi;
    if (banner.ada_gambar) {
      hero.style.background = `linear-gradient(#101c38b3, #101c38b3), url("${urlGambar(banner)}") center / cover`;
    }
  }

  const profil = pilih("profil")[0];
  if (profil) {
    const p = document.querySelector("#profil p");
    p.textContent = profil.isi;
    p.className = "isi";
    document.querySelector("#profil .facts")?.remove(); // sudah termasuk di isi profil
    const foto = document.querySelector("#profil figure");
    if (profil.ada_gambar) {
      foto.querySelector("img").src = urlGambar(profil);
      foto.querySelector("img").alt = profil.judul;
      foto.querySelector("figcaption").textContent = profil.judul;
    }
  }

  const sosial = pilih("sosial").filter((r) => /^https:\/\//i.test(r.info));
  if (sosial.length) {
    document.querySelectorAll(".social").forEach((wadah) => {
      wadah.replaceChildren(...sosial.map((row) => {
        const a = elemen("a", row.judul);
        a.href = row.info;
        a.target = "_blank";
        a.rel = "noopener noreferrer";
        return a;
      }));
    });
  }

  const kontak = pilih("kontak")[0];
  if (kontak) {
    const kolom = document.querySelector("#kontak .two > div");
    const sosial = kolom.querySelector(".social");
    const teks = elemen("p", "", "isi");
    // Email dan nomor telepon tetap bisa diklik
    kontak.isi.split(/([\w.+-]+@[\w-]+\.[\w.]+\w|\b0[\d-]{8,}\d)/).forEach((bagian, i) => {
      if (i % 2 === 0) return teks.append(bagian);
      const a = elemen("a", bagian);
      a.href = bagian.includes("@") ? `mailto:${bagian}` : `tel:${bagian.replace(/-/g, "")}`;
      teks.append(a);
    });
    kolom.replaceChildren(elemen("h3", kontak.judul), teks, sosial, $("buka"));
  }
}

if (new URLSearchParams(location.search).has("pratinjau")) {
  window.addEventListener("message", (event) => {
    if (event.origin !== location.origin || !Array.isArray(event.data?.rows)) return;
    tampilkan(event.data.rows);
    const tujuan = { banner: "beranda", visimisi: "visimisi" }[event.data.fokus] || event.data.fokus;
    $(tujuan)?.scrollIntoView();
  });
} else {
  new BroadcastChannel("konten").onmessage = () => location.reload();
  fetch(`${API_URL}/konten`)
    .then((res) => (res.ok ? res.json() : Promise.reject(res.status)))
    .then(tampilkan)
    .catch((error) => console.error("Gagal memuat konten:", error));
}
