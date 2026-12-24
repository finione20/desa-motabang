const THEME_KEY = "desa_motabang_theme";
const API_URL = ["localhost", "127.0.0.1"].includes(location.hostname)
  ? "http://localhost:3000/api"
  : "/api";
const $ = (id) => document.getElementById(id);

// Sudah login? Langsung ke portal
if (sesiAktif()) location.replace("pilih.html");

// Mode gelap/terang (tersimpan, sama dengan beranda)
let saved = null;
try { saved = localStorage.getItem(THEME_KEY); } catch {}
let dark = saved ? saved === "dark" : matchMedia("(prefers-color-scheme: dark)").matches;
const applyTheme = () => (document.documentElement.dataset.theme = dark ? "dark" : "light");
applyTheme();
$("themeToggle").onclick = () => {
  dark = !dark;
  applyTheme();
  try { localStorage.setItem(THEME_KEY, dark ? "dark" : "light"); } catch {}
};

$("togglePass").onclick = () => {
  const show = $("password").type === "password";
  $("password").type = show ? "text" : "password";
  $("togglePass").textContent = show ? "Tutup" : "Lihat";
  $("togglePass").setAttribute("aria-pressed", show);
};

function showMessage(type, text) {
  $("result").className = type;
  $("result").textContent = text;
}

$("loginForm").onsubmit = async (event) => {
  event.preventDefault();
  const username = $("username").value.trim();
  const password = $("password").value.trim();

  if (!username || !password) return showMessage("error", "Username dan password wajib diisi");
  if (username.length < 3) return showMessage("error", "Username minimal 3 karakter");

  const button = $("btnLogin");
  button.disabled = true;
  button.textContent = "Memproses...";
  showMessage("", "");

  try {
    const res = await fetch(`${API_URL}/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ username, password }),
    });
    const data = await res.json().catch(() => ({}));

    if (!res.ok) return showMessage("error", data.message || `Login gagal (${res.status})`);
    if (!data.user) return showMessage("error", "Data login tidak valid");

    try {
      localStorage.setItem("userLogin", JSON.stringify(data.user));
    } catch {
      return showMessage("error", "Browser memblokir penyimpanan sesi login.");
    }

    showMessage("success", "Login berhasil, mengalihkan...");
    setTimeout(() => (location.href = "pilih.html"), 800);
  } catch {
    showMessage("error", "Server tidak dapat dihubungi. Coba lagi nanti.");
  } finally {
    button.disabled = false;
    button.textContent = "Masuk";
  }
};

// Autofokus hanya di desktop supaya keyboard HP tidak langsung muncul
if (matchMedia("(pointer: fine)").matches) $("username").focus();
