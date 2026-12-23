if (!localStorage.getItem("userLogin")) location.replace("login.html");

const API_URL = ["localhost", "127.0.0.1"].includes(location.hostname)
  ? "http://localhost:3000/api"
  : "/api";
const THEME_KEY = "desa_motabang_theme";
const $ = (id) => document.getElementById(id);

// Mode gelap/terang (sama dengan beranda dan login)
const saved = localStorage.getItem(THEME_KEY);
let dark = saved ? saved === "dark" : matchMedia("(prefers-color-scheme: dark)").matches;
const applyTheme = () => (document.documentElement.dataset.theme = dark ? "dark" : "light");
applyTheme();
$("themeToggle").onclick = () => {
  dark = !dark;
  applyTheme();
  localStorage.setItem(THEME_KEY, dark ? "dark" : "light");
};

try {
  const user = JSON.parse(localStorage.getItem("userLogin"));
  $("userName").textContent = user?.username || "Admin";
} catch {}

const hour = new Date().getHours();
$("greeting").textContent =
  hour >= 5 && hour < 12 ? "Selamat pagi"
  : hour >= 12 && hour < 15 ? "Selamat siang"
  : hour >= 15 && hour < 18 ? "Selamat sore"
  : "Selamat malam";

$("logout").onclick = () => {
  localStorage.removeItem("userLogin");
  location.href = "login.html";
};

fetch(`${API_URL}/penduduk/stats`)
  .then((res) => (res.ok ? res.json() : Promise.reject(res.status)))
  .then((data) => ($("totalPenduduk").textContent = Number(data.total || 0).toLocaleString("id-ID")))
  .catch((error) => console.error("Gagal memuat statistik:", error));
