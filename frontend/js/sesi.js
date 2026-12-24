// Sesi login: dipakai beranda, login, dan portal.
// Ini hanya untuk tampilan. Keamanan data tetap dijaga server (requireAuth).
function sesiAktif() {
  try {
    const user = JSON.parse(localStorage.getItem("userLogin"));
    if (!user) return null;
    const isi = JSON.parse(atob(user.token.split(".")[0].replace(/-/g, "+").replace(/_/g, "/")));
    if (isi.exp * 1000 > Date.now()) return user;
  } catch {}
  try { localStorage.removeItem("userLogin"); } catch {}
  return null;
}
