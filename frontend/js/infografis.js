// Infografis penduduk: grafik CSS tanpa pustaka tambahan
(() => {
  const angka = (n) => n.toLocaleString("id-ID");
  const el = (tag, kelas, teks) => Object.assign(document.createElement(tag), { className: kelas || "", textContent: teks ?? "" });
  const WARNA = ["#12808f", "#e5a50a", "#2f7d4f", "#c2603f", "#5b6fb5", "#8a8f98"];

  function kartu(judul, isi, lebar) {
    const k = el("section", lebar ? "kotak lebar" : "kotak");
    k.append(el("h3", "", judul), isi);
    return k;
  }

  // Batang mendatar: cocok untuk label panjang
  function batang(data, ket) {
    const maks = Math.max(...data.map((d) => d.jumlah));
    const total = data.reduce((a, d) => a + d.jumlah, 0);
    const ul = el("ul", "batang");
    data.forEach((d) => {
      const li = el("li");
      const jalur = el("i");
      const p = `${(d.jumlah / maks) * 100}%`;
      jalur.style.background = `linear-gradient(90deg, #12808f ${p}, var(--line) ${p})`;
      li.append(el("span", "", d.label), el("b", "", `${angka(d.jumlah)} ${ket ? ket(d) : `(${Math.round((d.jumlah / total) * 100)}%)`}`), jalur);
      ul.append(li);
    });
    return ul;
  }

  function kolom(data) {
    const maks = Math.max(...data.map((d) => d.jumlah)) || 1;
    const ul = el("ul", "kolom");
    data.forEach((d) => {
      const li = el("li");
      const tiang = el("i");
      tiang.style.height = `${(d.jumlah / maks) * 130}px`;
      li.append(el("b", "", angka(d.jumlah)), tiang, el("span", "", d.label));
      ul.append(li);
    });
    return ul;
  }

  // Satu batang terbagi + keterangan: cocok untuk sedikit kelompok
  function komposisi(data) {
    const total = data.reduce((a, d) => a + d.jumlah, 0);
    const wadah = el("div"), garis = el("div", "bagi"), ul = el("ul", "legenda");
    garis.setAttribute("aria-hidden", "true");
    data.forEach((d, i) => {
      const warna = WARNA[i % WARNA.length];
      const potong = el("i"), titik = el("i"), li = el("li");
      potong.style.cssText = `flex:${d.jumlah};background:${warna}`;
      titik.style.background = warna;
      garis.append(potong);
      li.append(titik, el("span", "", d.label), el("b", "", `${angka(d.jumlah)} (${Math.round((d.jumlah / total) * 100)}%)`));
      ul.append(li);
    });
    wadah.append(garis, ul);
    return wadah;
  }

  const api = ["localhost", "127.0.0.1"].includes(location.hostname) ? "http://localhost:3000/api" : "/api";
  fetch(`${api}/penduduk/stats/publik`)
    .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
    .then((d) => {
      const isi = [];
      const tambah = (judul, data, gambar, lebar) => {
        if (data.some((x) => x.jumlah)) isi.push(kartu(judul, gambar(data), lebar));
      };
      tambah("Kelompok usia (tahun)", d.usia, kolom, true);
      tambah("Penduduk per dusun", d.dusun, (x) => batang(x, (r) => `jiwa, ${angka(r.kk)} KK`), true);
      tambah("Pendidikan", d.pendidikan, batang);
      tambah("Pekerjaan", d.pekerjaan, batang);
      tambah("Agama", d.agama, komposisi);
      tambah("Status perkawinan", d.status, komposisi);
      if (!isi.length) return;
      const wadah = document.getElementById("info");
      wadah.replaceChildren(...isi, el("p", "catatan", "Kelompok kurang dari 5 orang digabung untuk menjaga privasi warga."));
      wadah.hidden = false;
    })
    .catch((e) => console.error("Gagal memuat infografis:", e));
})();
