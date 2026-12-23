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
