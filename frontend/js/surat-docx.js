// Mengisi template kop desa. Semua teks di-escape agar file Word tidak rusak.
const esc = (s) => String(s ?? "").replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\uFFFE\uFFFF]/g, "")
  .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

const run = (t, gaya = "") => `<w:r><w:rPr>${gaya}<w:sz w:val="24"/></w:rPr><w:t xml:space="preserve">${esc(t)}</w:t></w:r>`;
// Urutan elemen di dalam pPr wajib: tabs, spacing, ind, jc
const par = (isi, ppr = "", sebelum = 0) => {
  const tabs = ppr.match(/<w:tabs>.*?<\/w:tabs>/)?.[0] || "";
  return `<w:p><w:pPr>${tabs}<w:spacing w:before="${sebelum}" w:after="0" w:line="276" w:lineRule="auto"/>${ppr.replace(tabs, "")}</w:pPr>${isi}</w:p>`;
};

// Gambar melayang di atas teks. Posisi dan ukuran dalam EMU (360000 = 1 cm)
const gambar = (id, x, y, cx, cy) => `<w:r><w:drawing><wp:anchor distT="0" distB="0" distL="0" distR="0" simplePos="0" relativeHeight="${251700000 + id}" behindDoc="0" locked="0" layoutInCell="1" allowOverlap="1"><wp:simplePos x="0" y="0"/><wp:positionH relativeFrom="column"><wp:posOffset>${x}</wp:posOffset></wp:positionH><wp:positionV relativeFrom="paragraph"><wp:posOffset>${y}</wp:posOffset></wp:positionV><wp:extent cx="${cx}" cy="${cy}"/><wp:wrapNone/><wp:docPr id="${100 + id}" name="Aset${id}"/><a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:nvPicPr><pic:cNvPr id="${100 + id}" name="Aset${id}"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="rIdAset${id}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:anchor></w:drawing></w:r>`;

const huruf = (baris) => baris.map((x, i) => `${String.fromCharCode(97 + i)}. ${x}`);

// zip = JSZip berisi template, aset = {ttd, cap} data URL PNG (atau null)
async function isiTemplate(zip, s, aset) {
  const xml = await zip.file("word/document.xml").async("string");
  const awalJudul = xml.indexOf("</w:tbl>") + 8;
  const sect = xml.slice(xml.lastIndexOf("<w:sectPr"));

  const tengah = '<w:jc w:val="center"/>';
  const kanan = '<w:ind w:left="4900"/><w:jc w:val="center"/>';
  const baris = ([label, nilai]) => par(run(`${label}\t: ${nilai}`),
    '<w:tabs><w:tab w:val="left" w:pos="3200"/></w:tabs><w:ind w:left="3400" w:hanging="2680"/>');
  const paragraf = (t) => t.split("\n").filter((x) => x.trim())
    .map((x) => par(run(x.trim()), '<w:ind w:firstLine="720"/><w:jc w:val="both"/>')).join("");

  let ttd = "";
  if (aset) {
    ["ttd", "cap"].forEach((n) => zip.file(`word/media/${n}.png`, aset[n].split(",")[1], { base64: true, createFolders: false }));
    let rels = await zip.file("word/_rels/document.xml.rels").async("string");
    const tambah = ["ttd", "cap"].map((n, i) => `<Relationship Id="rIdAset${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/${n}.png"/>`).join("");
    zip.file("word/_rels/document.xml.rels", rels.replace("</Relationships>", `${tambah}</Relationships>`));
    const g = aset.geser;
    ttd = gambar(1, 3600000 + g.ttd.x, -430000 + g.ttd.y, 1600000, 1600000) + gambar(2, 2880000 + g.cap.x, -260000 + g.cap.y, 1340000, 1340000);
  }

  const isi = [
    par(run(s.judul.toUpperCase(), '<w:b/><w:u w:val="single"/>'), tengah, 240),
    par(run(`No: ${s.nomor}`), tengah), par(""),
    paragraf(s.pembuka), par(""), ...s.data.map(baris), par(""),
    paragraf(s.keterangan),
    s.keperluan ? par("") + par(run(`Keperluan : ${s.keperluan}`), '<w:ind w:left="720"/>') : "",
    s.ketLain.length ? par("") + par(run("Ket. Lain :"), '<w:ind w:left="720"/>') +
      huruf(s.ketLain).map((x) => par(run(x), '<w:ind w:left="1300" w:hanging="300"/>')).join("") : "",
    par(""), paragraf(s.penutup), par(""),
    par(run("Dikeluarkan di\t: Motabang"), '<w:tabs><w:tab w:val="left" w:pos="7100"/></w:tabs><w:ind w:left="5400"/>'),
    par(run(`Pada Tanggal\t: ${s.tanggal}`, '<w:u w:val="single"/>'), '<w:tabs><w:tab w:val="left" w:pos="7100"/></w:tabs><w:ind w:left="5400"/>'),
    par(""), par(run("Mengetahui"), kanan), par(run("Sangadi Motabang"), kanan),
    par(ttd, kanan), par(""), par(""), par(""),
    par(run(s.sangadi, '<w:b/><w:u w:val="single"/>'), kanan),
    par(run("Tembusan :", '<w:u w:val="single"/>')), par(run("1. Arsip"), '<w:ind w:left="360"/>'),
  ].join("");

  // Entri folder di dalam zip bisa membuat Word menolak file
  Object.keys(zip.files).filter((n) => n.endsWith("/")).forEach((n) => delete zip.files[n]);
  zip.file("word/document.xml", xml.slice(0, awalJudul) + isi + sect, { createFolders: false });
  return zip;
}

/* ===== Template yang di-upload sendiri ===== */

// Teks paragraf sebagai satu aliran, walau Word memecahnya jadi banyak potongan
function potongan(p) {
  return [...p.getElementsByTagName("*")]
    .filter((n) => n.nodeName === "w:t" || (n.nodeName === "w:tab" && n.parentNode.nodeName === "w:r"))
    .map((n) => ({ n, teks: n.nodeName === "w:t" ? n.textContent : "\t" }));
}
const teksP = (p) => potongan(p).map((x) => x.teks).join("");

// Ganti karakter [awal, akhir) tanpa merusak format huruf
function ganti(p, awal, akhir, baru) {
  let pos = 0;
  let sudah = false;
  for (const { n, teks } of potongan(p)) {
    const a = pos;
    const b = (pos += teks.length);
    if (n.nodeName !== "w:t" || b < awal || a > akhir || (b === awal && akhir > awal) || (a === akhir && sudah)) continue;
    const kiri = teks.slice(0, Math.max(0, awal - a));
    const kanan = teks.slice(Math.max(0, akhir - a));
    n.textContent = kiri + (sudah ? "" : baru) + kanan;
    n.setAttribute("xml:space", "preserve");
    sudah = true;
  }
}

const bergaris = (n) => {
  const u = n.parentNode.getElementsByTagName("w:u")[0];
  return Boolean(u) && u.getAttribute("w:val") !== "none";
};

// Nama bergaris bawah (tanda tangan), tanpa label
function namaGaris(p) {
  const grup = [];
  let pos = 0, g = null;
  for (const { n, teks } of potongan(p)) {
    if (n.nodeName === "w:t" && bergaris(n)) {
      if (!g) grup.push((g = { awal: pos, teks: "" }));
      g.teks += teks;
    } else g = null;
    pos += teks.length;
  }
  return grup.flatMap((x) => [...x.teks.matchAll(/\S+(?: {1,2}\S+)*/g)].map((m) => ({ awal: x.awal + m.index, teks: m[0] })))
    .filter((x) => /^[A-Za-z][A-Za-z .,'’-]{2,44}$/.test(x.teks) && !/surat|keterangan|tembusan|tanggal|sangadi|mengetahui|arsip|pelapor|desa/i.test(x.teks));
}

const PILIHAN = [[/\b(laki[- ]?laki|perempuan)\b/i, "Jenis kelamin di kalimat", ["Laki-laki", "Perempuan"]],
  [/\b(almarhumah|almarhum)\b/i, "Sebutan almarhum", ["Almarhum", "Almarhumah"]]];

// Kenali {Isian}, baris "Label : isi", nama tanda tangan, dan kata pilihan
function deteksi(doc) {
  const hasil = [];
  [...doc.getElementsByTagName("w:p")].forEach((p, i) => {
    const t = teksP(p);
    const kurung = [...t.matchAll(/\{+([^{}]{1,40})\}+/g)];
    if (kurung.length) {
      kurung.forEach((m) => hasil.push({ id: `k:${m[1].trim()}`, label: m[1].trim(), p: i, contoh: "" }));
      return;
    }
    const m = t.match(/^\s*([A-Za-z][A-Za-z0-9 .\/()'-]{0,38}?)\s*:\s*(.*)$/);
    if (m && !/^tembusan/i.test(m[1])) return hasil.push({ id: `b:${i}`, label: m[1].trim(), p: i, contoh: m[2].trim() });
    if (t.includes(":")) return;
    namaGaris(p).forEach((x, n) => hasil.push({ id: `u:${i}:${n}`, p: i, auto: true, awal: x.awal, contoh: x.teks,
      label: /dilapanga/i.test(x.teks) ? "Nama Sangadi" : `Nama tanda tangan (di file: ${x.teks})` }));
    PILIHAN.forEach(([pola, label, pilihan], n) => {
      const c = t.match(pola);
      if (c) hasil.push({ id: `p:${i}:${n}`, p: i, auto: true, label: `⚠ ${label}`, contoh: c[0], pilihan });
    });
  });
  // Label yang berulang (Nama, Umur, ...) dibedakan menurut bagiannya
  const baris = [...doc.getElementsByTagName("w:p")].map(teksP);
  const jumlah = {};
  hasil.forEach((f) => (jumlah[f.label] = (jumlah[f.label] || 0) + 1));
  const pakai = {};
  hasil.filter((f) => f.id.startsWith("b:") && jumlah[f.label] > 1).forEach((f) => {
    let i = f.p - 1;
    while (i >= 0 && (!baris[i].trim() || baris[i].includes(":"))) i--;
    const j = (baris[i] || "").trim();
    f.bagian = /pelapor/i.test(j) ? "Pelapor" : /istri dari/i.test(j) ? "Suami" : /ibu/i.test(j) ? "Ibu"
      : /ayah/i.test(j) ? "Ayah" : j.slice(0, 30) || "bagian atas";
    f.dasar = f.label;
    let label = `${f.label} – ${f.bagian}`;
    pakai[label] = (pakai[label] || 0) + 1;
    f.label = pakai[label] > 1 ? `${label} ${pakai[label]}` : label;
  });
  return hasil;
}

async function bacaDocx(zip) {
  return new DOMParser().parseFromString(await zip.file("word/document.xml").async("string"), "application/xml");
}

// Semua huruf (isi, kop, kaki) dijadikan Times New Roman
async function timesNewRoman(zip) {
  for (const nama of Object.keys(zip.files).filter((n) => /^word\/(document|header\d*|footer\d*)\.xml$/.test(n))) {
    const doc = new DOMParser().parseFromString(await zip.file(nama).async("string"), "application/xml");
    for (const r of [...doc.getElementsByTagName("w:r")]) {
      let rpr = [...r.childNodes].find((n) => n.nodeName === "w:rPr");
      if (!rpr) rpr = r.insertBefore(doc.createElement("w:rPr"), r.firstChild);
      [...rpr.childNodes].filter((n) => n.nodeName === "w:rFonts").forEach((n) => rpr.removeChild(n));
      const f = doc.createElement("w:rFonts");
      ["ascii", "hAnsi", "cs", "eastAsia"].forEach((k) => f.setAttribute(`w:${k}`, "Times New Roman"));
      const gaya = [...rpr.childNodes].find((n) => n.nodeName === "w:rStyle");
      rpr.insertBefore(f, gaya ? gaya.nextSibling : rpr.firstChild);
    }
    zip.file(nama, new XMLSerializer().serializeToString(doc), { createFolders: false });
  }
}

// kolom = daftar id yang dipakai, nilai = {label: isian}
async function isiUpload(zip, kolom, nilai, aset, tambahan = {}) {
  const doc = await bacaDocx(zip);
  const ps = [...doc.getElementsByTagName("w:p")];
  const bersih = (v) => String(v || "").replace(/[\x00-\x1F]/g, " ");
  const semua = deteksi(doc);
  const ada = (k) => semua.some((f) => f.label.toLowerCase().replace(/[^a-z]/g, "") === k);
  // Salin paragraf (format ikut) dengan teks baru
  const salin = (contoh, teks) => {
    const q = contoh.cloneNode(true);
    ganti(q, 0, teksP(q).length, bersih(teks));
    return q;
  };
  const poin = (v) => String(v || "").split("\n").map((x) => x.trim()).filter(Boolean)
    .map((x, n) => `${String.fromCharCode(97 + n)}. ${x}`);

  // Keperluan / Ket. Lain yang tidak ada di template disisipkan sebelum kalimat "Demikian"
  const demikian = ps.find((p) => /^\s*demikian/i.test(teksP(p)));
  const sisip = [];
  if (tambahan.keperluan && !ada("keperluan")) sisip.push(`Keperluan : ${tambahan.keperluan}`);
  if (tambahan.ketLain && !ada("ketlain")) {
    const baris = poin(tambahan.ketLain);
    if (baris.length) sisip.push("Ket. Lain :", ...baris);
  }
  if (sisip.length) {
    if (!demikian) throw new Error('Tambahkan {Keperluan} atau {Ket Lain} di template, atau kalimat "Demikian ...".');
    sisip.forEach((t) => demikian.parentNode.insertBefore(salin(demikian, t), demikian));
  }

  // Nama tanda tangan & kata pilihan (dari belakang supaya posisi huruf tidak bergeser)
  semua.filter((f) => f.auto && kolom.includes(f.id)).reverse().forEach((f) => {
    const v = nilai[f.label];
    if (v === undefined) return;
    const p = ps[f.p];
    const awal = f.awal ?? teksP(p).indexOf(f.contoh);
    if (awal < 0) return;
    ganti(p, awal, awal + f.contoh.length, bersih(f.contoh === f.contoh.toUpperCase() ? v.toUpperCase() : v));
  });

  semua.filter((f) => !f.auto && kolom.includes(f.id)).forEach((f) => {
    const p = ps[f.p];
    const t = teksP(p);
    let isian = bersih(nilai[f.label]);
    if (f.label.toLowerCase().replace(/[^a-z]/g, "") === "ketlain") {
      const baris = poin(nilai[f.label]);
      let setelah = p;
      baris.forEach((x) => {
        const q = salin(p, x);
        p.parentNode.insertBefore(q, setelah.nextSibling);
        setelah = q;
      });
      isian = f.id.startsWith("k:") && !t.includes(":") ? "Ket. Lain :" : "";
    }
    if (f.id.startsWith("k:")) {
      [...t.matchAll(/\{+([^{}]{1,40})\}+/g)].reverse()
        .filter((m) => m[1].trim() === f.label)
        .forEach((m) => ganti(p, m.index, m.index + m[0].length, isian));
    } else {
      const titik = t.indexOf(":");
      const awal = titik + 1 + t.slice(titik + 1).match(/^\s*/)[0].length;
      ganti(p, awal, t.length, (awal === titik + 1 ? " " : "") + isian);
    }
  });
  zip.file("word/document.xml", new XMLSerializer().serializeToString(doc), { createFolders: false });
  if (aset) await tempelTtd(zip, aset.geser);
  if (aset) for (const n of ["ttd", "cap"]) zip.file(`word/media/${n}.png`, aset[n].split(",")[1], { base64: true, createFolders: false });
  Object.keys(zip.files).filter((n) => n.endsWith("/")).forEach((n) => delete zip.files[n]);
  return zip;
}

// TTD & cap ditempel di paragraf "Sangadi ..." terakhir
async function tempelTtd(zip, g) {
  let xml = await zip.file("word/document.xml").async("string");
  const target = (xml.match(/<w:p[ >](?:(?!<\/w:p>)[\s\S])*<\/w:p>/g) || []).filter((p) => {
    const t = p.replace(/<[^>]+>/g, "").trim();
    return /sangadi/i.test(t) && t.length < 45;
  }).pop();
  if (!target) throw new Error('Template ini tidak punya baris "Sangadi" untuk tempat tanda tangan digital.');
  // Deklarasi namespace gambar, kalau template belum punya
  for (const [k, v] of [["wp", "drawingml/2006/wordprocessingDrawing"], ["r", "officeDocument/2006/relationships"], ["a", "drawingml/2006/main"]]) {
    if (!xml.includes(`xmlns:${k}="`)) xml = xml.replace("<w:document ", `<w:document xmlns:${k}="http://schemas.openxmlformats.org/${v}" `);
  }
  // Cari titik tengah baris "Sangadi" (satuan twip, 1 twip = 635 EMU)
  const angka = (teks, pola, def) => Number(teks.match(pola)?.[1] ?? def);
  const lebar = angka(xml, /<w:pgSz [^>]*w:w="(\d+)"/, 11906) - angka(xml, /<w:pgMar [^>]*w:left="(\d+)"/, 1440) - angka(xml, /<w:pgMar [^>]*w:right="(\d+)"/, 1440);
  const kiri = angka(target, /<w:ind [^>]*w:(?:left|start)="(\d+)"/, 0);
  const tengah = /<w:jc w:val="center"/.test(target)
    ? (kiri + lebar) / 2
    : kiri + target.replace(/<[^>]+>/g, "").replace(/\s+$/, "").length * 60;
  const x = Math.round(tengah * 635);
  xml = xml.replace(target, () => target.replace(/<\/w:p>$/, gambar(1, x - 900000 + g.ttd.x, -400000 + g.ttd.y, 1600000, 1600000) + gambar(2, x - 1650000 + g.cap.x, -230000 + g.cap.y, 1340000, 1340000) + "</w:p>"));
  zip.file("word/document.xml", xml, { createFolders: false });
  const relPath = "word/_rels/document.xml.rels";
  const rels = await zip.file(relPath).async("string");
  zip.file(relPath, rels.replace("</Relationships>", ["ttd", "cap"].map((n, i) => `<Relationship Id="rIdAset${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/${n}.png"/>`).join("") + "</Relationships>"), { createFolders: false });
  const tipePath = "[Content_Types].xml";
  const tipe = await zip.file(tipePath).async("string");
  if (!tipe.includes('Extension="png"')) zip.file(tipePath, tipe.replace("</Types>", '<Default Extension="png" ContentType="image/png"/></Types>'));
}

// Data warga yang bisa dipasang ke kolom template
const SUMBER = ["Nama", "NIK", "Tempat/Tgl Lahir", "Jenis Kelamin", "Agama", "Status", "Pekerjaan", "Alamat", "Umur"];
const kunci = (label) => label.toLowerCase().replace(/[^a-z]/g, "");
const ALIAS = { nama: 0, namalengkap: 0, bernama: "", nik: 1, nonik: 1, tempattgllahir: 2, tempattanggallahir: 2, ttl: 2,
  jeniskelamin: 3, agama: 4, status: 5, statusperkawinan: 5, pekerjaan: 6, alamat: 7, umur: 8 };

const bawaanAtur = (f) => ({ id: f.id, label: f.dasar || f.label, bagian: f.bagian || "", sumber: ALIAS[kunci(f.dasar || f.label)] ?? "" });

// Pengaturan per kolom. Template lama hanya menyimpan daftar id.
function aturan(kolom, semua) {
  const lama = kolom.every((k) => typeof k === "string");
  return Object.fromEntries(semua.flatMap((f) => {
    const k = kolom.find((x) => (x.id || x) === f.id);
    if (!k && !(lama && f.auto)) return [];
    return [[f.id, typeof k === "object" ? k : bawaanAtur(f)]];
  }));
}

if (typeof module !== "undefined") module.exports = { timesNewRoman, teksP, isiTemplate, isiUpload, deteksi, bacaDocx };
