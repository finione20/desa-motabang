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

// Jam pelayanan dan status kantor, selalu dihitung dalam WITA
function aturJam(data) {
  const cocok = /(\d{1,2})[:.](\d{2})\s*[-–]\s*(\d{1,2})[:.](\d{2})/.exec(data?.info || "") || [null, "08", "00", "15", "00"];
  const [, j1, m1, j2, m2] = cocok;
  const libur = (data?.isi || "").split("\n").map((t) => t.trim()).filter(Boolean);
  const wita = new Date(new Date().toLocaleString("en-US", { timeZone: "Asia/Makassar" }));
  const tgl = [wita.getFullYear(), wita.getMonth() + 1, wita.getDate()].map((n) => String(n).padStart(2, "0")).join("-");
  const hari = libur.find((t) => t.startsWith(tgl));
  const menit = wita.getHours() * 60 + wita.getMinutes();
  const buka = wita.getDay() % 6 !== 0 && !hari && menit >= j1 * 60 + +m1 && menit < j2 * 60 + +m2;
  $("buka").textContent = buka ? "Kantor sedang buka." : `Kantor sedang tutup${hari ? ` (${hari.slice(10).trim() || "hari libur"})` : ""}.`;
  $("bukaHero").textContent = buka ? "Sedang buka" : "Sedang tutup";
  $("bukaHero").className = buka ? "buka" : "tutup";
  $("jamHero").textContent = `Senin–Jumat, ${j1}.${m1}–${j2}.${m2} WITA`;
  const tabel = document.createElement("table");
  [["Senin–Jumat", `${j1}.${m1}–${j2}.${m2}`], ["Sabtu, Minggu, hari besar", "Libur"]].forEach(([a, b]) => {
    const tr = tabel.insertRow();
    tr.append(Object.assign(document.createElement("th"), { textContent: a }));
    tr.insertCell().textContent = b;
  });
  $("jam").replaceChildren(tabel);
}
aturJam();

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

// Indeks Desa: tahun terbaru lengkap, tahun sebelumnya sebagai riwayat
function tampilIndeks(rows) {
  const persen = (a, b) => (a / b * 100).toLocaleString("id-ID", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const data = rows.map((r) => {
    const baris = (r.isi || "").split("\n");
    const dimensi = baris.map((t) => /^(.+?):\s*(\d+)\s*\/\s*(\d+)\s*$/.exec(t.trim())).filter((m) => m && +m[3] > 0).map((m) => [m[1], +m[2], +m[3]]);
    const [skor, maks] = dimensi.reduce(([a, b], d) => [a + d[1], b + d[2]], [0, 0]);
    return { tahun: r.judul, status: r.info, dimensi, skor, maks, sumber: baris.find((t) => /^sumber:/i.test(t.trim())) };
  }).filter((d) => d.maks).sort((a, b) => b.tahun.localeCompare(a.tahun));
  if (!data.length) return;
  const [d, ...lama] = data;
  const kepala = elemen("div", "", "skor");
  kepala.append(elemen("strong", persen(d.skor, d.maks)), elemen("span", `${d.status} · ${d.tahun} · ${d.skor} dari ${d.maks} poin`));
  $("isiIndeks").replaceChildren(kepala, ...d.dimensi.map(([nama, a, b]) => {
    const div = elemen("div", "", "dimensi");
    const bar = elemen("progress");
    bar.max = b;
    bar.value = a;
    bar.setAttribute("aria-label", nama);
    div.append(elemen("span", nama), bar, elemen("span", `${a}/${b} (${persen(a, b)}%)`));
    return div;
  }), ...lama.map((x) => elemen("p", `${x.tahun}: ${persen(x.skor, x.maks)} (${x.status})`)), elemen("small", d.sumber));
  $("indeks").hidden = $("ubinIndeks").hidden = false;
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
  return sec.querySelector(".kartu");
}

function tampilkan(rows) {
  const pilih = (jenis) => rows.filter((r) => r.jenis === jenis);

  [
    ["sejarah", "Sejarah Desa"], ["visimisi", "Visi dan Misi"], ["perangkat", "Perangkat Desa"],
    ["lembaga", "Lembaga Desa"], ["agenda", "Agenda"], ["berita", "Berita Desa"],
    ["wisata", "Wisata Desa"], ["potensi", "Potensi dan UMKM"], ["apbdes", "APBDes"], ["galeri", "Galeri"], ["unduhan", "Unduhan"],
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

  // Menu Jelajahi: isi dari Kelola Web menambah menu bawaan
  const terlama = (jenis) => [...pilih(jenis)].reverse();
  terlama("menu").filter((r) => /^(https:\/\/|#)/i.test(r.info)).forEach((r) => {
    const a = elemen("a", "");
    a.href = r.info;
    if (!r.info.startsWith("#")) { a.target = "_blank"; a.rel = "noopener noreferrer"; }
    a.append(elemen("span", r.isi || "🔗"), r.judul);
    document.querySelector(".ubin").append(a);
  });
  terlama("statistik").forEach((r) => {
    const div = elemen("div");
    div.append(elemen("dt", r.judul), elemen("dd", Number(r.info || 0).toLocaleString("id-ID")));
    document.querySelector(".stats").append(div);
  });
  const sambut = pilih("sambutan")[0];
  if (sambut) {
    const wadah = document.querySelector("#sambutan .sambut");
    const teks = elemen("div");
    teks.append(elemen("p", sambut.isi, "isi"), elemen("strong", sambut.judul));
    if (sambut.ada_gambar) {
      const img = elemen("img");
      img.src = urlGambar(sambut);
      img.alt = sambut.judul;
      wadah.append(img);
    }
    wadah.append(teks);
    $("sambutan").hidden = false;
  }
  tampilIndeks(pilih("idm"));
  if (pilih("jam")[0]) aturJam(pilih("jam")[0]);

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
    kolom.replaceChildren(elemen("h3", kontak.judul), teks, sosial, $("jam"), $("buka"));
  }
}

if (new URLSearchParams(location.search).has("pratinjau")) {
  window.addEventListener("message", (event) => {
    if (event.origin !== location.origin || !Array.isArray(event.data?.rows)) return;
    tampilkan(event.data.rows);
    const tujuan = { banner: "beranda", menu: "jelajahi", jam: "kontak", sosial: "kontak" }[event.data.fokus] || event.data.fokus;
    bukaBagian(tujuan);
  });
} else {
  new BroadcastChannel("konten").onmessage = () => location.reload();
  fetch(`${API_URL}/konten`)
    .then((res) => (res.ok ? res.json() : Promise.reject(res.status)))
    .then(tampilkan)
    .catch((error) => console.error("Gagal memuat konten:", error));
}

// Ringkasan APBDes: tampil hanya bila admin sudah menerbitkannya
fetch(`${API_URL}/publik/apbdes`).then((r) => (r.ok ? r.json() : null)).then((a) => {
  if (!a) return;
  const bagian = $("anggaran");
  bagian.querySelector("h2").textContent = `APBDes ${a.tahun}${a.jenis === "perubahan" ? " (Perubahan)" : ""}`;
  bagian.querySelector("table").append(...a.baris.map((b) => {
    const tr = document.createElement("tr");
    if (b.tebal) tr.className = "t";
    [b.uraian, b.jumlah === null ? "" : b.jumlah < 0 ? `(${rupiah(-b.jumlah)})` : rupiah(b.jumlah)].forEach((t) => (tr.insertCell().textContent = t));
    return tr;
  }));
  bagian.hidden = false;
  $("ubinAnggaran").hidden = false;
}).catch(() => {});

// Status login di header: nama pengguna dan tombol Keluar
const tombolMasuk = document.querySelector(".login");
const htmlMasuk = tombolMasuk.innerHTML;

function tampilSesi() {
  const user = sesiAktif();
  $("keluar")?.remove();
  tombolMasuk.classList.toggle("aktif", !!user);
  tombolMasuk.href = user ? "pilih.html" : "login.html";
  tombolMasuk.innerHTML = htmlMasuk;
  if (!user) return tombolMasuk.removeAttribute("aria-label");

  const nama = user.username || "Admin";
  tombolMasuk.querySelector("span").textContent = nama;
  const inisial = document.createElement("span");
  inisial.className = "inisial";
  inisial.textContent = nama.charAt(0).toUpperCase();
  tombolMasuk.append(inisial);
  tombolMasuk.setAttribute("aria-label", `Buka portal, masuk sebagai ${nama}`);

  const keluar = document.createElement("a");
  keluar.id = "keluar";
  keluar.href = "#";
  keluar.textContent = "Keluar";
  keluar.onclick = (e) => {
    e.preventDefault();
    try { localStorage.removeItem("userLogin"); } catch {}
    tampilSesi();
  };
  $("nav").querySelector(".wrap").append(keluar);
}

tampilSesi();
// Perbarui saat tombol Kembali, ganti tab, atau logout di tab lain
addEventListener("pageshow", tampilSesi);
addEventListener("storage", tampilSesi);
document.addEventListener("visibilitychange", tampilSesi);
