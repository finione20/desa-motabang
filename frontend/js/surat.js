const API = ["localhost", "127.0.0.1"].includes(location.hostname) ? "http://localhost:3000/api" : "/api";
const $ = (id) => document.getElementById(id);
const el = (tag, teks = "", kelas = "") => Object.assign(document.createElement(tag), { textContent: teks, className: kelas });
let user = null;
try { user = JSON.parse(localStorage.getItem("userLogin")); } catch {}
if (!user?.token) location.replace("login.html");
document.documentElement.dataset.theme = localStorage.getItem("desa_motabang_theme") || "light";

const WARGA = ["Nama", "NIK", "Tempat/Tgl Lahir", "Jenis Kelamin", "Agama", "Status", "Pekerjaan", "Alamat"];
const PEMBUKA = "Yang bertanda tangan di bawah ini Sangadi Desa Motabang, Kecamatan Lolak, Kabupaten Bolaang Mongondow, menerangkan bahwa:";
const TUTUP = "Demikian surat keterangan ini dibuat dengan sebenarnya untuk dipergunakan sebagaimana mestinya.";
// [nama menu, judul, keterangan, isian tambahan]
const JENIS = [
  ["SKTM", "Surat Keterangan Tidak Mampu", "Nama tersebut di atas adalah benar warga Desa Motabang yang tergolong keluarga tidak mampu.", []],
  ["Domisili", "Surat Keterangan Domisili", "Nama tersebut di atas adalah benar berdomisili di Desa Motabang.", []],
  ["Usaha", "Surat Keterangan Usaha", "Nama tersebut di atas adalah benar memiliki usaha di Desa Motabang.", ["Nama Usaha", "Lokasi Usaha"]],
  ["Kematian", "Surat Keterangan Kematian", "Nama tersebut di atas adalah benar warga Desa Motabang yang telah meninggal dunia.", ["Tanggal Meninggal", "Tempat Meninggal", "Penyebab"]],
  ["Kelahiran", "Surat Keterangan Kelahiran", "Nama tersebut di atas adalah benar lahir dari orang tua warga Desa Motabang.", ["Nama Ayah", "Nama Ibu"]],
  ["Pengantar", "Surat Pengantar", "Nama tersebut di atas adalah benar warga Desa Motabang dan diberikan pengantar keperluan di bawah.", []],
  ["Lainnya", "Surat Keterangan", "Nama tersebut di atas adalah benar warga Desa Motabang.", []],
];

let aset = null;
let template = null;
const tglPanjang = (v) => v ? new Date(v).toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" }) : "";

let tpl = null; // template upload yang sedang dipakai

function kotak(label, nilai = "") {
  const l = Object.assign(document.createElement("label"), { textContent: label });
  const i = document.createElement(/ketlain/.test(kunci(label)) ? "textarea" : "input");
  i.value = nilai;
  i.dataset.label = label;
  l.append(i);
  return l;
}

const isian = () => [...$("isian").querySelectorAll("[data-label]")];

function buatIsian() {
  const lama = Object.fromEntries(isian().map((i) => [i.dataset.label, i.value]));
  ["bawaan1", "bawaan2", "bawaan3", "bawaan4"].forEach((n) => ($(n).hidden = Boolean(tpl)));
  const punya = (k) => Boolean(tpl?.semua.some((f) => kunci(f.label) === k));
  $("keperluan").hidden = document.querySelector('[for="keperluan"]').hidden = punya("keperluan");
  $("ketLain").hidden = document.querySelector('[for="ketLain"]').hidden = punya("ketlain");
  $("nomor").required = $("tanggal").required = !tpl; // kolom tersembunyi jangan menahan unduhan
  if (tpl) return isianTemplate();
  const j = JENIS[$("jenis").value];
  $("isian").replaceChildren(...[...WARGA, ...j[3]].map((x) => kotak(x, lama[x])));
  $("judul").value = j[1];
  $("pembuka").value = PEMBUKA;
  $("keterangan").value = j[2];
  $("penutup").value = TUTUP;
}

// Satu kotak per bagian (Ayah, Ibu, Pelapor, ...), masing-masing punya pencarian warga sendiri
function isianTemplate() {
  const atur = aturan(tpl.kolom, tpl.semua);
  const grup = new Map();
  tpl.semua.filter((f) => atur[f.id]).forEach((f) => {
    const a = atur[f.id];
    if (!grup.has(a.bagian)) grup.set(a.bagian, []);
    if (!grup.get(a.bagian).some((x) => x.f.label === f.label)) grup.get(a.bagian).push({ f, a });
  });
  $("isian").replaceChildren(...[...grup].map(([bagian, daftar]) => {
    const kotakBagian = el("fieldset");
    if (bagian) kotakBagian.append(el("legend", bagian));
    const inputs = daftar.map(({ f, a }) => {
      const k = kunci(f.dasar || f.label);
      const nilai = a.label === "Nama Sangadi" || /dikeluarkandi/.test(k) ? f.contoh
        : /^(padatanggal|tanggal|tanggalsurat)$/.test(k) ? tglPanjang(new Date()) : "";
      const l = el("label", f.pilihan ? `⚠ ${a.label.replace("⚠ ", "")}` : a.label);
      const input = document.createElement(f.pilihan ? "select" : k === "ketlain" ? "textarea" : "input");
      if (f.pilihan) input.append(...f.pilihan.map((v) => new Option(v)));
      input.value = f.pilihan ? f.pilihan.find((v) => v.toLowerCase()[0] === f.contoh.toLowerCase()[0]) && f.pilihan.find((v) => v.length === f.contoh.length) || f.pilihan[0] : nilai;
      input.dataset.label = f.label;
      input.dataset.sumber = a.sumber;
      l.append(input);
      return l;
    });
    if (daftar.some((x) => x.a.sumber !== "")) kotakBagian.append(...cariWarga(bagian, inputs));
    kotakBagian.append(...inputs);
    return kotakBagian;
  }));
}

function cariWarga(bagian, inputs) {
  const l = el("label", `Cari data warga${bagian ? ` untuk ${bagian}` : ""} (nama atau NIK)`);
  const cari = Object.assign(document.createElement("input"), { type: "search", autocomplete: "off" });
  const hasil = el("div");
  l.append(cari);
  pencarian(cari, hasil, (data) => inputs.forEach((label) => {
    const input = label.querySelector("[data-sumber]");
    if (input.dataset.sumber !== "") input.value = data[input.dataset.sumber] || "";
  }));
  return [l, hasil];
}

function ambil() {
  return {
    judul: $("judul").value, nomor: $("nomor").value.trim(), tanggal: tglPanjang($("tanggal").value),
    pembuka: $("pembuka").value, keterangan: $("keterangan").value, keperluan: $("keperluan").value.trim(),
    ketLain: $("ketLain").value.split("\n").map((x) => x.trim()).filter(Boolean),
    penutup: $("penutup").value, sangadi: $("sangadi").value,
    data: isian().filter((i) => i.value.trim()).map((i) => [i.dataset.label, i.value.trim()]),
  };
}

async function buatFile() {
  const zip = await JSZip.loadAsync(tpl ? tpl.buffer : template);
  const tanda = $("digital").checked && aset ? { ...aset, geser } : null;
  if (tpl) {
    const nilai = Object.fromEntries(isian().map((i) => [i.dataset.label, i.value]));
    // Nama tanda tangan yang dikosongkan mengikuti nama pelapor
    const atur = aturan(tpl.kolom, tpl.semua);
    const nama = tpl.semua.filter((f) => atur[f.id] && kunci(f.dasar || f.label) === "nama");
    const pelapor = nama.find((f) => /pelapor/i.test(atur[f.id].bagian)) || nama.at(-1);
    tpl.semua.filter((f) => f.id.startsWith("u:") && atur[f.id] && !nilai[f.label]).forEach((f) => (nilai[f.label] = nilai[pelapor?.label] || ""));
    await isiUpload(zip, Object.keys(atur), nilai, tanda, { keperluan: $("keperluan").value.trim(), ketLain: $("ketLain").value });
  } else await isiTemplate(zip, ambil(), tanda);
  await timesNewRoman(zip);
  return zip.generateAsync({ type: "blob", compression: "DEFLATE",
    mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" });
}

// Posisi TTD & cap (EMU, selisih dari posisi awal), disimpan per jenis surat
const awalGeser = () => ({ ttd: { x: 0, y: 0 }, cap: { x: 0, y: 0 } });
const kunciGeser = () => `posisi_ttd_${$("jenis").value.startsWith("t") ? $("jenis").value : "bawaan"}`;
let geser = awalGeser();
function muatGeser() {
  try { geser = JSON.parse(localStorage.getItem(kunciGeser())) || awalGeser(); } catch { geser = awalGeser(); }
}

function pasangGeser() {
  $("atur").hidden = !$("digital").checked;
  if (!$("digital").checked || !aset) return;
  for (const img of $("kertas").querySelectorAll("img")) {
    const n = ["ttd", "cap"].find((k) => img.src.split(",")[1] === aset[k].split(",")[1]);
    if (!n) continue;
    img.classList.add("geser");
    img.draggable = false;
    img.onpointerdown = (e) => {
      e.preventDefault();
      img.setPointerCapture(e.pointerId);
      // skala layar terhadap ukuran asli (1 px = 9525 EMU)
      const skala = img.getBoundingClientRect().width / ((n === "ttd" ? 1600000 : 1340000) / 9525);
      let dx = 0, dy = 0;
      img.onpointermove = (m) => {
        dx = (m.clientX - e.clientX) / skala;
        dy = (m.clientY - e.clientY) / skala;
        img.style.transform = `translate(${dx}px, ${dy}px)`;
      };
      img.onpointerup = img.onpointercancel = () => {
        img.onpointermove = img.onpointerup = img.onpointercancel = null;
        geser[n].x += Math.round(dx * 9525);
        geser[n].y += Math.round(dy * 9525);
        localStorage.setItem(kunciGeser(), JSON.stringify(geser));
        pratinjau();
      };
    };
  }
}
$("ulangPosisi").onclick = () => {
  geser = awalGeser();
  localStorage.removeItem(kunciGeser());
  pratinjau();
};

// Pratinjau = file Word yang sama dengan yang akan diunduh
let tundaLihat;
function pratinjau() {
  clearTimeout(tundaLihat);
  tundaLihat = setTimeout(async () => {
    if (!template) return;
    try {
      await docx.renderAsync(await buatFile(), $("kertas"), null, { useBase64URL: true, experimental: true });
      pasangGeser();
    } catch (e) { $("pesan").textContent = e.message; }
  }, 400);
}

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

function pencarian(cari, hasil, pakai) {
  let tunda;
  cari.oninput = () => {
    clearTimeout(tunda);
    tunda = setTimeout(async () => {
      const q = cari.value.trim();
      if (q.length < 3) return hasil.replaceChildren();
      try {
        const { data } = await api(`/penduduk?limit=8&search=${encodeURIComponent(q)}`);
        if (q !== cari.value.trim()) return;
        hasil.replaceChildren(...data.map((w) => {
          const b = el("button", `${w.nama} | ${w.nik || "-"} | ${w.dusun || "-"}`);
          b.type = "button";
          b.onclick = () => {
            // urutan sama dengan SUMBER
            pakai([w.nama, w.nik, [w.tempat_lahir, tglPanjang(w.tanggal_lahir)].filter(Boolean).join(", "),
              w.jenis_kelamin, w.agama, w.status, w.pekerjaan, [w.alamat, w.dusun].filter(Boolean).join(", "),
              umur(w.tanggal_lahir)]);
            hasil.replaceChildren();
            cari.value = "";
            pratinjau();
          };
          return b;
        }));
        if (!data.length) hasil.append(el("p", "Tidak ditemukan. Isi manual di bawah.", "redup"));
      } catch (e) { $("pesan").textContent = e.message; }
    }, 300);
  };
}
const umur = (t) => t ? String(Math.floor((Date.now() - new Date(t)) / 31557600000)) : "";
pencarian($("cari"), $("hasil"), (data) => isian().forEach((input) => {
  const n = WARGA.indexOf(input.dataset.label);
  if (n >= 0) input.value = data[n] || "";
}));

$("form").onsubmit = async (event) => {
  event.preventDefault();
  if ($("digital").checked && !aset) return ($("pesan").textContent = "Tanda tangan digital belum tersedia.");
  $("unduh").disabled = true;
  try {
    const blob = await buatFile();
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `${tpl ? tpl.nama : $("judul").value} - ${isian().find((i) => kunci(i.dataset.label) === "nama")?.value || "surat"}`.replace(/[\\/:*?"<>|]/g, "-") + ".docx";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    $("pesan").textContent = "Surat sudah diunduh.";
  } catch (e) {
    console.error(e);
    $("pesan").textContent = e.message || "Surat gagal dibuat.";
  } finally {
    $("unduh").disabled = false;
  }
};

function awalTanggal() {
  $("tanggal").value = new Date().toLocaleDateString("en-CA");
}
async function muatDaftar() {
  const [rows, sembunyi] = await Promise.all([api("/template"), api("/template/sembunyi")]).catch(() => [[], []]);
  $("jenis").replaceChildren(
    ...JENIS.map((j, i) => new Option(j[0], i)).filter((o) => !sembunyi.includes(o.text)),
    ...rows.map((r) => new Option(r.nama, `t${r.id}`)));
  await pilihJenis();
}
async function pilihJenis() {
  const v = $("jenis").value;
  try {
    tpl = null;
    $("cari").hidden = document.querySelector('[for="cari"]').hidden = v.startsWith("t");
    $("hasil").replaceChildren();
    if (v.startsWith("t")) {
      const data = await api(`/template/${v.slice(1)}`);
      const buffer = await (await fetch(data.file)).arrayBuffer();
      const doc = await bacaDocx(await JSZip.loadAsync(buffer));
      tpl = { ...data, buffer, semua: deteksi(doc) };
    }
    muatGeser();
    buatIsian();
    pratinjau();
  } catch (e) { $("pesan").textContent = e.message; }
}
$("jenis").onchange = pilihJenis;

$("form").oninput = () => pratinjau();
$("form").onreset = () => setTimeout(() => { $("jenis").selectedIndex = 0; $("isian").replaceChildren(); pilihJenis(); awalTanggal(); $("pesan").textContent = ""; pratinjau(); });
$("jenis").replaceChildren(...JENIS.map((j, i) => new Option(j[0], i)));
muatGeser();
buatIsian();
muatDaftar();
awalTanggal();
pratinjau();

(async () => {
  try {
    const res = await fetch("assets/template-surat.docx");
    if (!res.ok) throw new Error("Template surat tidak ditemukan");
    template = await res.arrayBuffer();
    const hasil = await api("/aset");
    if (hasil.ttd && hasil.cap) aset = hasil;
    else $("pesan").textContent = "Tanda tangan digital belum dipasang di database.";
    pratinjau();
  } catch (e) { $("pesan").textContent = e.message; }
})();
