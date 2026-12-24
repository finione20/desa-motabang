// Beranda dipecah menjadi beberapa halaman dalam satu file, diatur lewat #alamat
const HALAMAN = {
  beranda: ["beranda", "jelajahi", "sambutan", "statistik", "pengumuman", "berita"],
  profil: ["profil", "sejarah", "visimisi", "perangkat", "lembaga"],
  infografis: ["statistik", "indeks", "anggaran", "apbdes"],
  informasi: ["pengumuman", "berita", "agenda", "galeri", "wisata", "potensi"],
  layanan: ["layanan", "unduhan", "kontak"],
};

// Alamat bisa berupa nama halaman (#profil) atau nama bagian (#kontak, #indeks)
function halamanDari(nama) {
  if (HALAMAN[nama]) return nama;
  return ["infografis", "informasi", "profil", "layanan", "beranda"].find((h) => HALAMAN[h].includes(nama));
}

let halamanAktif = "beranda";
function tataHalaman() {
  document.body.dataset.hal = halamanAktif;
  document.querySelectorAll("main > section").forEach((s) => s.classList.toggle("lain", !HALAMAN[halamanAktif].includes(s.id)));
  document.querySelectorAll("#nav a:not(#keluar)").forEach((a) => {
    if (a.hash === `#${halamanAktif}`) a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  });
}

function bukaBagian(nama) {
  const halaman = halamanDari(nama);
  if (!halaman) return; // mis. tautan "Lewati ke konten"
  halamanAktif = halaman;
  tataHalaman();
  if (nama === halaman) scrollTo({ top: 0, behavior: "instant" });
  else document.getElementById(nama)?.scrollIntoView();
}

// Tautan ringkas di Beranda
[["statistik", "infografis", "Lihat infografis lengkap"], ["pengumuman", "informasi", "Lihat semua informasi"]].forEach(([id, tujuan, teks]) => {
  const a = Object.assign(document.createElement("a"), { className: "semua", href: `#${tujuan}`, textContent: teks });
  document.querySelector(`#${id} .wrap`).append(a);
});

// Bagian dari Kelola Website dibuat belakangan, jadi ditata ulang saat muncul
new MutationObserver(tataHalaman).observe(document.getElementById("utama"), { childList: true });
addEventListener("hashchange", () => bukaBagian(location.hash.slice(1) || "beranda"));
tataHalaman();
if (location.hash) bukaBagian(location.hash.slice(1));
