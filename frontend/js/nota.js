// Nota belanja: tidak dikirim ke database. Draf hanya disimpan di browser ini.
if (!sesiAktif()) location.replace("login.html");

const $ = (id) => document.getElementById(id);
const KUNCI = "desa_motabang_nota";
const KOP = ["PEMERINTAH KABUPATEN BOLAANG MONGONDOW", "KECAMATAN LOLAK", "DESA MOTABANG"];
document.documentElement.dataset.theme = localStorage.getItem("desa_motabang_theme") || (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");

const angka = (t) => Number(String(t).replace(/\D/g, "")) || 0; // harga: "65.000" = 65000
const desimal = (t) => Math.max(0, Number(String(t).replace(",", ".")) || 0); // volume: "1,5" boleh
const rp = (n) => `Rp ${Math.round(n).toLocaleString("id-ID")}`;
const el = (tag, teks, sifat) => Object.assign(document.createElement(tag), { textContent: teks ?? "" }, sifat);

function terbilang(n) {
  const s = ["", "satu", "dua", "tiga", "empat", "lima", "enam", "tujuh", "delapan", "sembilan", "sepuluh", "sebelas"];
  const t = (x) => {
    if (x < 12) return s[x];
    if (x < 20) return `${t(x - 10)} belas`;
    if (x < 100) return `${t(Math.floor(x / 10))} puluh ${t(x % 10)}`;
    if (x < 200) return `seratus ${t(x - 100)}`;
    if (x < 1000) return `${t(Math.floor(x / 100))} ratus ${t(x % 100)}`;
    if (x < 2000) return `seribu ${t(x - 1000)}`;
    for (const [b, nama] of [[1e12, "triliun"], [1e9, "miliar"], [1e6, "juta"], [1e3, "ribu"]])
      if (x >= b) return `${t(Math.floor(x / b))} ${nama} ${t(x % b)}`;
  };
  const hasil = n ? t(Math.round(n)).replace(/\s+/g, " ").trim() : "nol";
  return `${hasil.charAt(0).toUpperCase()}${hasil.slice(1)} rupiah`;
}

const BIDANG = ["nomor", "tanggal", "toko", "keperluan", "sangadi", "kaur"];

function tambahBaris(data = {}) {
  const div = el("div", "", { className: "item" });
  const isian = (kunci, label, sifat) => {
    const l = el("label", label, { className: kunci });
    const input = el("input", "", { ...sifat, value: data[kunci] ?? "" });
    input.dataset.k = kunci;
    l.append(input);
    div.append(l);
    return input;
  };
  isian("nama", "Nama barang");
  isian("volume", "Banyak", { inputMode: "decimal" });
  const satuan = isian("satuan", "Satuan");
  satuan.setAttribute("list", "satuanUmum");
  const harga = isian("harga", "Harga satuan", { inputMode: "numeric" });
  harga.addEventListener("input", () => (harga.value = harga.value && angka(harga.value).toLocaleString("id-ID")));
  const jumlah = el("label", "Jumlah");
  jumlah.append(el("output"));
  const hapus = el("button", "✕", { type: "button", title: "Hapus barang" });
  hapus.setAttribute("aria-label", "Hapus barang");
  hapus.onclick = () => {
    div.remove();
    if (!$("baris").children.length) tambahBaris();
    hitung();
  };
  div.append(jumlah, hapus);
  $("baris").append(div);
  return div;
}

function ambil() {
  const d = Object.fromEntries(BIDANG.map((k) => [k, $(k).value.trim()]));
  d.baris = [...$("baris").children].map((div) => Object.fromEntries([...div.querySelectorAll("input")].map((i) => [i.dataset.k, i.value.trim()])));
  return d;
}

// Barang yang ikut dicetak atau diekspor
const terisi = (d) => d.baris.filter((b) => b.nama).map((b) => ({ ...b, volume: desimal(b.volume), harga: angka(b.harga) }));

function hitung() {
  let total = 0;
  for (const div of $("baris").children) {
    const n = Math.round(desimal(div.querySelector("[data-k=volume]").value) * angka(div.querySelector("[data-k=harga]").value));
    div.querySelector("output").textContent = rp(n);
    total += n;
  }
  $("total").textContent = rp(total);
  $("terbilang").textContent = terbilang(total);
  try { localStorage.setItem(KUNCI, JSON.stringify(ambil())); } catch {}
}

function periksa() {
  const d = ambil(), barang = terisi(d);
  const salah = !d.tanggal ? "Isi tanggal nota." : !d.toko ? "Isi nama toko." : !barang.length ? "Isi minimal satu barang."
    : barang.some((b) => !b.volume || !b.harga) ? "Lengkapi banyak dan harga setiap barang." : "";
  $("pesan").textContent = salah;
  if (salah) return null;
  d.barang = barang;
  d.total = barang.reduce((a, b) => a + Math.round(b.volume * b.harga), 0);
  d.tgl = new Date(`${d.tanggal}T00:00:00`).toLocaleDateString("id-ID", { dateStyle: "long" });
  return d;
}

function susunCetak(d) {
  const tabel = (kelas, rows) => {
    const t = el("table", "", { className: kelas });
    rows.forEach(([sel, tag = "td", angkaDari = 99]) => {
      const tr = t.insertRow();
      sel.forEach((isi, i) => tr.append(el(tag, isi, { className: i >= angkaDari ? "k" : "" })));
    });
    return t;
  };
  const kop = el("div", "", { className: "kop" }), teks = el("div");
  teks.append(KOP[0], el("br"), KOP[1], el("br"), el("b", KOP[2]));
  kop.append($("logoKop"), teks);
  const barang = tabel("barang", [
    [["No", "Nama barang", "Banyak", "Satuan", "Harga satuan", "Jumlah"], "th"],
    ...d.barang.map((b, i) => [[i + 1, b.nama, b.volume.toLocaleString("id-ID"), b.satuan, rp(b.harga), rp(b.volume * b.harga)], "td", 4]),
  ]);
  const akhir = barang.insertRow();
  akhir.append(el("th", "Total", { colSpan: 5, className: "k" }), el("th", rp(d.total), { className: "k" }));
  const ttd = el("div", "", { className: "ttd" });
  [["Menyetujui,", "Sangadi Motabang", d.sangadi], ["Mengetahui,", "Kaur Perencanaan", d.kaur]].forEach(([a, jabatan, nama], i) => {
    const kotak = el("div");
    kotak.append(el("p", i ? `Motabang, ${d.tgl}` : "\u00a0"), el("p", a), el("p", jabatan), el("u", nama));
    ttd.append(kotak);
  });
  $("cetak").replaceChildren(
    kop, el("h1", "NOTA BELANJA"),
    tabel("data", [[["Nomor", `: ${d.nomor || "-"}`]], [["Tanggal", `: ${d.tgl}`]], [["Toko", `: ${d.toko}`]], [["Keperluan", `: ${d.keperluan || "-"}`]]]),
    barang, el("p", `Terbilang: ${terbilang(d.total)}`, { className: "bilang" }), ttd
  );
}

async function buatExcel(d) {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("Nota Belanja", { pageSetup: { paperSize: 9, orientation: "portrait", fitToPage: true, fitToWidth: 1, fitToHeight: 0, horizontalCentered: true } });
  ws.columns = [6, 34, 10, 10, 17, 19].map((width) => ({ width }));
  const tengah = { horizontal: "center", vertical: "middle" };
  const garis = { style: "thin" };
  const tulis = (alamat, nilai, gaya = {}) => {
    if (alamat.includes(":")) ws.mergeCells(alamat);
    Object.assign(ws.getCell(alamat.split(":")[0]), { value: nilai }, gaya);
  };
  [...KOP, "NOTA BELANJA"].forEach((t, i) => tulis(`A${i + 1 + (i === 3)}:F${i + 1 + (i === 3)}`, t, { alignment: tengah, font: { bold: i >= 2, size: i >= 2 ? 14 : 11, underline: i === 3 } }));
  ws.getRow(3).eachCell({ includeEmpty: true }, (c) => (c.border = { bottom: { style: "double" } }));
  try {
    const gambar = await (await fetch("assets/lambangkab.png")).arrayBuffer();
    const bmp = await createImageBitmap(new Blob([gambar]));
    ws.addImage(wb.addImage({ buffer: gambar, extension: "png" }), { tl: { col: 0.1, row: 0.1 }, ext: { width: (56 * bmp.width) / bmp.height, height: 56 } });
  } catch {} // tanpa logo tetap bisa diunduh
  [["Nomor", d.nomor || "-"], ["Tanggal", d.tgl], ["Toko", d.toko], ["Keperluan", d.keperluan || "-"]].forEach(([a, b], i) => {
    tulis(`A${7 + i}`, a);
    tulis(`C${7 + i}:F${7 + i}`, `: ${b}`);
  });
  const kepala = ws.getRow(12);
  kepala.values = ["No", "Nama barang", "Banyak", "Satuan", "Harga satuan", "Jumlah"];
  const awal = 13;
  d.barang.forEach((b, i) => {
    const r = awal + i;
    ws.getRow(r).values = [i + 1, b.nama, b.volume, b.satuan, b.harga, { formula: `ROUND(C${r}*E${r},0)`, result: Math.round(b.volume * b.harga) }];
  });
  const jml = awal + d.barang.length;
  tulis(`A${jml}:E${jml}`, "Total", { alignment: { horizontal: "right" } });
  tulis(`F${jml}`, { formula: `SUM(F${awal}:F${jml - 1})`, result: d.total });
  for (let r = 12; r <= jml; r++)
    for (let c = 1; c <= 6; c++) {
      const sel = ws.getCell(r, c);
      sel.border = { top: garis, left: garis, bottom: garis, right: garis };
      sel.alignment = { vertical: "top", wrapText: true, horizontal: r === 12 ? "center" : sel.alignment?.horizontal };
      if (r === 12 || r === jml) sel.font = { bold: true };
      if (r > 12 && c >= 5) sel.numFmt = '"Rp" #,##0';
    }
  tulis(`A${jml + 1}:F${jml + 1}`, `Terbilang: ${terbilang(d.total)}`, { font: { italic: true }, alignment: { wrapText: true } });
  const t = jml + 3;
  [["A", "B", ["", "Menyetujui,", "Sangadi Motabang"], d.sangadi], ["D", "F", [`Motabang, ${d.tgl}`, "Mengetahui,", "Kaur Perencanaan"], d.kaur]].forEach(([a, z, atas, nama]) => {
    atas.forEach((v, i) => tulis(`${a}${t + i}:${z}${t + i}`, v, { alignment: tengah }));
    tulis(`${a}${t + 7}:${z}${t + 7}`, nama, { alignment: tengah, font: { bold: true, underline: true } });
  });
  return wb.xlsx.writeBuffer();
}

// Muat draf terakhir
let draf = null;
try { draf = JSON.parse(localStorage.getItem(KUNCI)); } catch {}
const hariIni = () => new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Makassar" });
BIDANG.forEach((k) => { if (draf?.[k]) $(k).value = draf[k]; });
if (!$("tanggal").value) $("tanggal").value = hariIni();
(draf?.baris?.length ? draf.baris : [{}]).forEach(tambahBaris);
hitung();

// Logo kop dimuat sejak awal supaya ikut tercetak
const logo = el("img", "", { id: "logoKop", src: "assets/lambangkab.png", alt: "" });
$("cetak").append(logo);

$("form").oninput = () => { $("pesan").textContent = ""; hitung(); };
$("tambah").onclick = () => { tambahBaris().querySelector("input").focus(); hitung(); };
// Enter di daftar barang = baris baru, bukan cetak
$("baris").onkeydown = (e) => {
  if (e.key !== "Enter" || e.target.tagName !== "INPUT") return;
  e.preventDefault();
  $("tambah").click();
};
$("form").onsubmit = (e) => {
  e.preventDefault();
  const d = periksa();
  if (!d) return;
  susunCetak(d);
  const judul = document.title;
  document.title = `Nota Belanja ${d.toko} ${d.tanggal}`; // jadi nama file PDF
  print();
  document.title = judul;
};
$("excel").onclick = async () => {
  const d = periksa();
  if (!d) return;
  $("excel").disabled = true;
  try {
    const url = URL.createObjectURL(new Blob([await buatExcel(d)], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }));
    el("a", "", { href: url, download: `Nota Belanja ${d.toko} ${d.tanggal}.xlsx`.replace(/[\\/:*?"<>|]/g, "-") }).click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  } catch (e) {
    console.error(e);
    $("pesan").textContent = "Excel gagal dibuat. Periksa koneksi internet lalu muat ulang.";
  } finally {
    $("excel").disabled = false;
  }
};
$("baru").onclick = () => {
  if (!confirm("Kosongkan isian dan buat nota baru?")) return;
  ["nomor", "toko", "keperluan"].forEach((k) => ($(k).value = ""));
  $("tanggal").value = hariIni();
  $("baris").replaceChildren();
  tambahBaris();
  hitung();
};
