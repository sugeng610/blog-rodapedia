// Menyusun web: halaman artikel, daftar artikel, sitemap, robots.txt.
// Dijalankan otomatis oleh Cloudflare setiap ada perubahan di GitHub.
import { readFileSync, writeFileSync, readdirSync, mkdirSync } from "node:fs";


// ===== Pengaturan per situs (dikenali otomatis dari nama proyek di wrangler.toml) =====
const SITUS = {
  blog: {
    nama: "Blog Rodapedia", label: "", slogan: "Panduan membeli dan merawat kendaraan",
    kategori: ["Motor", "Mobil", "Sparepart", "Perawatan", "Tips Beli"], jenis: "panduan", umum: "",
    deskripsi: "Panduan praktis membeli, merawat, dan menjual motor, mobil, serta sparepart untuk pemilik kendaraan di Indonesia.",
    pendukung: "blog pendukung", diSini: "di blog ini", ini: "Blog ini",
    peringatan: "Gunakan sebagai panduan umum. Untuk urusan rem, mesin, dan kelistrikan, periksakan kendaraan ke bengkel dan ikuti buku manual.",
    tebak: j => /beli|bekas|harga|kredit/i.test(j) ? "Tips Beli" : /sparepart|aki|ban\b|oli|busi|kampas/i.test(j) ? "Sparepart"
      : /motor/i.test(j) ? "Motor" : /mobil/i.test(j) ? "Mobil" : "Perawatan",
  },
  adumekanik: {
    nama: "Adu Mekanik Rodapedia", label: "Adu Mekanik", slogan: "Bandingkan dulu, baru pilih",
    kategori: ["Motor", "Mobil", "Sparepart", "Perawatan"], jenis: "perbandingan",
    umum: " vs versus atau lebih mana perbandingan bandingkan",
    deskripsi: "Perbandingan motor, mobil, sparepart, dan cara perawatan agar pemilik kendaraan di Indonesia bisa memilih dengan tepat.",
    pendukung: "halaman perbandingan pendukung", diSini: "di sini", ini: "Situs ini",
    peringatan: "Gunakan sebagai panduan umum. Untuk urusan rem, mesin, dan kelistrikan, periksakan kendaraan ke bengkel dan ikuti buku manual.",
    tebak: j => /aki|ban\b|oli|busi|kampas|sparepart/i.test(j) ? "Sparepart"
      : /motor/i.test(j) ? "Motor" : /mobil/i.test(j) ? "Mobil" : "Perawatan",
  },
  sejarah: {
    nama: "Sejarah Rodapedia", label: "Sejarah", slogan: "Cerita di balik kendaraan kita",
    kategori: ["Motor", "Mobil", "Merek", "Teknologi"], jenis: "cerita sejarah",
    umum: " vs versus atau lebih mana perbandingan bandingkan sejarah asal usul awal mula perkembangan pertama dunia indonesia",
    deskripsi: "Sejarah motor, mobil, merek, dan teknologi kendaraan di dunia dan Indonesia.",
    pendukung: "halaman sejarah kendaraan pendukung", diSini: "di sini", ini: "Situs ini",
    peringatan: "Tahun, nama, dan peristiwa bisa saja keliru, jadi cocokkan dengan sumber resmi sebelum mengutip.",
    tebak: j => /motor|vespa|skuter/i.test(j) ? "Motor" : /mobil/i.test(j) ? "Mobil" : /merek|pabrik/i.test(j) ? "Merek" : "Teknologi",
  },
};
const MENU = [["blog", "Blog"], ["adumekanik", "Adu Mekanik"], ["adumodif", "Adu Modif"], ["sejarah", "Sejarah"]];
const proyek = /^\s*name\s*=\s*"([^"]+)"/m.exec(readFileSync("wrangler.toml", "utf8"))?.[1] || "";
const KUNCI = Object.keys(SITUS).find(k => proyek.startsWith(k));
if (!KUNCI) throw new Error(`Nama proyek "${proyek}" di wrangler.toml tidak dikenali. Harus diawali blog, adumekanik, atau sejarah.`);
const C = SITUS[KUNCI];

const SITE = `https://${KUNCI}.rodapedia.com`;
const INDUK = "https://rodapedia.com";
const NAMA = C.nama;
const SLOGAN = C.slogan;
const KATEGORI = C.kategori;
const slugKat = k => "kategori-" + k.toLowerCase().replace(/\s+/g, "-");

const esc = s => String(s).replace(/&(?!#?\w+;)/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

// Hanya tag aman yang dipertahankan dari tulisan Gemini.
const BOLEH = new Set(["h2","h3","p","ul","ol","li","strong","em","b","i","a","table","thead","tbody","tr","th","td","br"]);
function bersihkan(html) {
  return html
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<(script|style|iframe|form|svg|h1|nav|header|footer)\b[\s\S]*?<\/\1>/gi, "")
    .replace(/<(\/?)([a-zA-Z][\w-]*)([^>]*)>/g, (_, tutup, tag, attr) => {
      tag = tag.toLowerCase();
      if (!BOLEH.has(tag)) return "";
      if (tag === "a" && !tutup) {
        const href = /href\s*=\s*["']([^"']+)["']/i.exec(attr)?.[1] || "";
        // Link keluar hanya boleh ke rodapedia.com
        return /^https:\/\/(www\.|blog\.|adumekanik\.|sejarah\.)?rodapedia\.com(\/|$)/.test(href) ? `<a href="${esc(href)}">` : "<a>";
      }
      return `<${tutup}${tag}>`;
    });
}

let adaFoto = false;
function halaman({ judul, deskripsi, path, isi, jenis = "website", index = true, judulTab, remah, gambar }) {
  const url = SITE + path;
  const data = { "@context": "https://schema.org", "@type": jenis === "article" ? "Article" : "WebPage",
    headline: judul, description: deskripsi, url, publisher: { "@type": "Organization", name: "Rodapedia", url: INDUK } };
  if (gambar) data.image = gambar;
  return `<!DOCTYPE html>
<html lang="id">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(judulTab || judul)}</title>
<meta name="description" content="${esc(deskripsi)}">
${index ? `<link rel="canonical" href="${url}">` : '<meta name="robots" content="noindex">'}
<meta property="og:title" content="${esc(judul)}">
<meta property="og:description" content="${esc(deskripsi)}">
<meta property="og:type" content="${jenis}">
<meta property="og:url" content="${url}">
${gambar ? `<meta property="og:image" content="${esc(gambar)}">
<meta name="twitter:card" content="summary_large_image">` : ""}
<link rel="icon" type="image/png" href="/favicon.png">
<link rel="stylesheet" href="/style.css">
<style>nav{display:flex;flex-wrap:wrap;gap:2px 14px;align-items:center}nav a{margin:0}nav a[aria-current]{color:#fbbf24;font-weight:700}@media(max-width:420px){nav{gap:2px 10px}nav a{font-size:.85rem}}[hidden]{display:none!important}.bar{display:flex;flex-wrap:wrap;gap:0 12px;align-items:flex-start;margin:0 0 16px}.bar .kategori{margin:0}.kategori a[aria-current]{background:#c2410c;border-color:#c2410c;color:#fff}.cari{flex:1 1 150px;min-width:150px;margin:0 0 8px}.cari input{box-sizing:border-box;width:100%;height:41px;padding:0 16px;border:1px solid #d1d5db;border-radius:999px;font:inherit;font-size:.95rem;background:#fff;color:inherit}.info{color:#4b5563;margin:0 0 12px}.foto{margin:0 0 20px}.foto img{display:block;width:100%;height:auto;aspect-ratio:800/553;object-fit:cover;border-radius:10px;background:#e5e7eb}.foto figcaption{font-size:.8rem;color:#4b5563;margin-top:6px}.foto figcaption a{color:inherit}.daftar .bf a{display:grid;grid-template-columns:200px 1fr;gap:16px;align-items:center}.daftar .bf img{display:block;width:100%;height:auto;aspect-ratio:400/277;object-fit:cover;border-radius:8px;background:#e5e7eb}@media(max-width:560px){.daftar .bf a{grid-template-columns:1fr;gap:10px}}</style>
<script type="application/ld+json">${JSON.stringify(data).replace(/</g, "\\u003c")}</script>
${remah ? `<script type="application/ld+json">${JSON.stringify({ "@context": "https://schema.org", "@type": "BreadcrumbList",
  itemListElement: [["Beranda", "/"], ...remah].map(([name, u], i) => ({ "@type": "ListItem", position: i + 1, name, item: SITE + u })) }).replace(/</g, "\\u003c")}</script>` : ""}
</head>
<body>
<header><div class="wrap">
<a class="logo" href="/"><img src="/logo.png" alt="${NAMA}" width="177" height="32" fetchpriority="high">${C.label ? `<span>${C.label}</span>` : ""}</a>
<nav>${MENU.map(([k, n]) => k === KUNCI ? `<a href="/" aria-current="page">${n}</a>` : `<a href="https://${k}.rodapedia.com">${n}</a>`).join("")}<a href="/tentang">Tentang</a><a href="${INDUK}">Jual Beli</a></nav>
</div></header>
<main class="wrap">
${isi}
<aside class="ajakan"><p>Cari atau jual kendaraan dan sparepart?</p><a class="tombol" href="${INDUK}">Buka Rodapedia.com</a></aside>
</main>
<footer><div class="wrap"><a href="/tentang">Tentang</a><a href="/privasi">Privasi</a><a href="${INDUK}">Rodapedia.com</a>${adaFoto ? '<a href="https://www.pexels.com" rel="noopener">Foto: Pexels</a>' : ""}</div></footer>
</body>
</html>`;
}

// ===== Foto =====
// Make menambahkan tiga baris <meta name="foto|foto-kredit|foto-link"> di akhir file artikel.
// Hanya alamat foto Pexels yang diterima.
const FOTO_OK = /^https:\/\/images\.pexels\.com\/photos\/\d+\/[\w.%-]+\.(?:jpe?g|png|webp)(?:\?[\w=&%.,-]*)?$/i;

const daftar = [];
for (const f of readdirSync("artikel").filter(f => /^[a-z0-9-]+\.html$/.test(f))) {
  const mentah = readFileSync("artikel/" + f, "utf8").replace(/```(html)?/g, "").trim();
  const teks = s => (s || "").replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
  const judul = teks(/<h1[^>]*>([\s\S]*?)<\/h1>/i.exec(mentah)?.[1] || /<title>([\s\S]*?)<\/title>/i.exec(mentah)?.[1]);
  const body = /<body[^>]*>([\s\S]*?)<\/body>/i.exec(mentah)?.[1];
  const isi = body ? bersihkan(body).trim() : "";
  const kata = teks(isi.replace(/</g, " <")).split(" ").length;
  // Artikel rusak atau terpotong tidak ditayangkan
  if (!judul || !/<\/html>/i.test(mentah) || kata < 300) { console.warn("DILEWATI:", f, `(${kata} kata)`); continue; }
  const deskripsi = teks(/<meta\s+name=["']description["']\s+content="([^"]*)"/i.exec(mentah)?.[1]
    || /<p>([\s\S]*?)<\/p>/i.exec(isi)?.[1]).slice(0, 160);
  const slug = f.replace(".html", "");
  const nomor = Number(/\d+/.exec(slug)?.[0] || 0);
  const tulis = teks(/<meta\s+name=["']kategori["']\s+content=["']([^"']*)/i.exec(mentah)?.[1]).toLowerCase();
  // Kategori dari Gemini; kalau kosong atau asing, ditebak dari judul
  const kategori = KATEGORI.find(k => k.toLowerCase() === tulis)
    || C.tebak(judul);
  const judulTab = teks(/<title>([\s\S]*?)<\/title>/i.exec(mentah)?.[1]) || judul;
  const metaFoto = n => teks(new RegExp(`<meta\\s+name=["']${n}["']\\s+content=["']([^"']*)`, "i").exec(mentah)?.[1]).replace(/&amp;/g, "&");
  const fotoUrl = metaFoto("foto"), fotoLink = metaFoto("foto-link");
  const foto = FOTO_OK.test(fotoUrl) ? { url: fotoUrl, kredit: metaFoto("foto-kredit").slice(0, 80),
    link: /^https:\/\/www\.pexels\.com\//.test(fotoLink) ? fotoLink : "https://www.pexels.com" } : null;
  daftar.push({ f, slug, judul, judulTab, deskripsi, nomor, kategori, isi, foto });
}
daftar.sort((a, b) => b.nomor - a.nomor);

// Foto otomatis untuk artikel yang belum punya foto (artikel lama, atau Pexels gagal saat artikel dibuat).
// Butuh variabel build PEXELS_KEY di Cloudflare. Tanpa itu, langkah ini dilewati dan artikel tetap tayang tanpa foto.
// Kata cari ditebak dari judul; foto dipilih dari 15 hasil teratas dengan urutan tetap per artikel, jadi tidak berubah-ubah.
const ATURAN = [
  [/kampas|pengereman|\brem\b|\babs\b/, "brake pads", "motorcycle brake disc"],
  [/\boli\b|pelumas/, "car engine oil", "motorcycle engine oil"],
  [/\bban\b|tubeless|pneumatik/, "car tires", "motorcycle tire"],
  [/\baki\b/, "car battery", "motorcycle battery"],
  [/filter udara/, "car air filter"],
  [/\bcat\b|kilap|wax|poles/, "car wax polishing"],
  [/interior|kabin/, "car interior cleaning"],
  [/lelang/, "used car auction", "motorcycle auction"],
  [/kaki-kaki|suspensi|shock/, "car suspension"],
  [/spare ?part|suku cadang/, "car spare parts", "motorcycle spare parts"],
  [/harga jual|menjual|jual motor/, "car dealership", "motorcycle dealership"],
  [/bekas|inspeksi|membeli/, "used car inspection", "used motorcycle"],
  [/vespa|skuter/, "vintage scooter"],
  [/\b(?:beat|mio)\b|matic|matik/, "scooter street"],
  [/avanza|xpander|kijang|mpv|keluarga/, "family minivan"],
  [/cvt|transmisi|\bdct\b|\bamt\b/, "automatic gearbox"],
  [/turbo/, "turbocharger engine"],
  [/\bv8\b/, "v8 engine"],
  [/rotary|wankel/, "rotary engine"],
  [/karburator|injeksi|\befi\b/, "vintage carburetor"],
  [/radiator|pendingin/, "car radiator"],
  [/silinder|blok mesin/, "engine cylinder block"],
  [/2-tak|2 tak|dua tak/, "two stroke motorcycle"],
  [/becak|roda tiga/, "tuk tuk street"],
  [/beetle|volkswagen/, "vintage beetle car"],
  [/lamborghini|ferrari|alfa romeo/, "classic sports car"],
  [/norton|klasik/, "classic motorcycle"],
  [/mobil listrik|listrik/, "electric car charging"],
  [/kolonial|hindia|nusantara|timor|nasional|model t|\bford\b|corolla|toyota/, "vintage car street"],
  [/mesin/, "car engine", "motorcycle engine"],
];
const KATEGORI_FOTO = { Motor: "motorcycle street", Mobil: "car road", Sparepart: "car spare parts", Perawatan: "car maintenance garage",
  "Tips Beli": "car dealership", Merek: "classic car", Teknologi: "car engine" };
const tebakKataFoto = a => {
  const t = (a.judul + " " + a.slug.replace(/-/g, " ")).toLowerCase();
  const motor = /motor|skuter|vespa|matic|matik|beat|mio|bebek/.test(t);
  const cocok = ATURAN.find(([re]) => re.test(t));
  return cocok ? (motor && cocok[2] ? cocok[2] : cocok[1]) : (KATEGORI_FOTO[a.kategori] || "car road");
};
const KUNCI_PEXELS = (process.env.PEXELS_KEY || "").trim();
let otomatis = 0;
if (KUNCI_PEXELS) {
  const tanpa = daftar.filter(a => !a.foto);
  const hasilCari = new Map();
  const cariPexels = async q => {
    if (hasilCari.has(q)) return hasilCari.get(q);
    let hasil = [];
    for (let t = 0; t < 3; t++) {
      try {
        const r = await fetch(`https://api.pexels.com/v1/search?query=${encodeURIComponent(q)}&orientation=landscape&per_page=15`,
          { signal: AbortSignal.timeout(20000), headers: { Authorization: KUNCI_PEXELS } });
        if (r.ok) { hasil = ((await r.json()).photos || []).filter(p => FOTO_OK.test(p?.src?.large || "")); break; }
        if (r.status < 500 && r.status !== 429) break;
      } catch {}
      await new Promise(s => setTimeout(s, 1000 * (t + 1)));
    }
    hasilCari.set(q, hasil);
    return hasil;
  };
  for (const a of tanpa.slice(0, 120)) {
    const daftarFoto = await cariPexels(tebakKataFoto(a));
    if (!daftarFoto.length) continue;
    const kode = [...a.slug].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
    const p = daftarFoto[kode % daftarFoto.length];
    a.foto = { url: p.src.large, kredit: String(p.photographer || "").slice(0, 80),
      link: /^https:\/\/www\.pexels\.com\//.test(p.url || "") ? p.url : "https://www.pexels.com" };
    otomatis++;
  }
}

// Foto diunduh ke public/foto (ukuran kecil), supaya ikut tersimpan di Cloudflare.
// Kalau unduhan gagal, foto tetap tampil lewat tautan langsung ke Pexels dan build tidak berhenti.
const varian = (u, w, h) => /[?&]w=\d+/.test(u) && /[?&]h=\d+/.test(u)
  ? u.replace(/([?&])w=\d+/, `$1w=${w}`).replace(/([?&])h=\d+/, `$1h=${h}`)
  : `${u.split("?")[0]}?auto=compress&cs=tinysrgb&w=${w}&h=${h}`;
const jenisFile = b => b[0] === 0xFF && b[1] === 0xD8 ? "jpg" : b[0] === 0x89 && b[1] === 0x50 ? "png"
  : b.toString("latin1", 0, 4) === "RIFF" && b.toString("latin1", 8, 12) === "WEBP" ? "webp" : null;
async function ambil(u) {
  for (let t = 0; t < 3; t++) {
    try {
      const r = await fetch(u, { signal: AbortSignal.timeout(20000), headers: { "user-agent": "Mozilla/5.0 (build rodapedia)" } });
      if (r.ok) {
        const b = Buffer.from(await r.arrayBuffer());
        const ext = jenisFile(b);
        return ext && b.length < 1.5e6 ? { b, ext } : null;
      }
      if (r.status < 500 && r.status !== 429) return null;
    } catch {}
    await new Promise(s => setTimeout(s, 800 * (t + 1)));
  }
  return null;
}
async function paralel(daftarKerja, n, fn) {
  let i = 0;
  await Promise.all(Array.from({ length: n }, async () => { while (i < daftarKerja.length) await fn(daftarKerja[i++]); }));
}
const berfoto = daftar.filter(a => a.foto);
let unduhan = 0, tautan = 0;
if (berfoto.length) {
  mkdirSync("public/foto", { recursive: true });
  const mulai = Date.now();
  await paralel(berfoto, 6, async a => {
    const besarU = varian(a.foto.url, 800, 553), kecilU = varian(a.foto.url, 400, 277);
    const besar = Date.now() - mulai > 8 * 60e3 ? null : await ambil(besarU);
    if (!besar) { a.foto.besar = besarU; a.foto.kecil = kecilU; tautan++; return; }
    writeFileSync(`public/foto/${a.slug}.${besar.ext}`, besar.b);
    a.foto.besar = `/foto/${a.slug}.${besar.ext}`;
    const kecil = await ambil(kecilU);
    if (kecil) { writeFileSync(`public/foto/${a.slug}-k.${kecil.ext}`, kecil.b); a.foto.kecil = `/foto/${a.slug}-k.${kecil.ext}`; }
    else a.foto.kecil = a.foto.besar;
    unduhan++;
  });
  adaFoto = true;
}
const mutlak = p => p.startsWith("/") ? SITE + p : p;

// Link internal otomatis: hanya ke artikel yang benar-benar ada
const UMUM = new Set(("cara tips panduan jitu mudah memilih pilih mengecek cek periksa merawat perawatan mengatasi mengenal kondisi " +
  "sebelum setelah saat ketika agar untuk yang dan atau di ke dari pada dengan berkualitas terbaik benar aman perjalanan jauh musim apa " +
  "kapan kenapa mengapa bagaimana anda tanda ciri penyebab harus perlu bisa" + C.umum).split(" "));
function frasa(a) {
  const hasil = [];
  let deret = [];
  for (const kata of [...a.slug.split("-"), ""]) {
    if (kata && !UMUM.has(kata) && !/^\d+$/.test(kata) && kata !== "artikel") { deret.push(kata); continue; }
    for (let n = deret.length; n >= 2; n--)
      for (let i = 0; i + n <= deret.length; i++) hasil.push(deret.slice(i, i + n).join(" "));
    deret = [];
  }
  return hasil.sort((x, y) => y.length - x.length);
}
const kataJudul = a => new Set(a.judul.toLowerCase().split(/[^a-z0-9]+/).filter(k => k.length > 2 && !UMUM.has(k)));
function terkait(a) {
  const k = kataJudul(a);
  const nilai = x => (x.kategori === a.kategori ? 2 : 0) + [...kataJudul(x)].filter(w => k.has(w)).length;
  return daftar.filter(x => x !== a).sort((x, y) => nilai(y) - nilai(x)).slice(0, 4);
}
function sisipkanLink(isi, a, calon) {
  const bagian = isi.split(/(<[^>]+>)/);
  let jumlah = 0;
  for (const x of calon) {
    if (jumlah >= 3) break;
    cari: for (const f of frasa(x)) {
      const pola = new RegExp(`\\b${f.replace(/ /g, "\\s+")}\\b`, "i");
      let diParagraf = 0, diLink = 0;
      for (let i = 0; i < bagian.length; i++) {
        const s = bagian[i];
        if (/^<(p|li)>$/.test(s)) diParagraf++;
        else if (/^<\/(p|li)>$/.test(s)) diParagraf--;
        else if (/^<a[ >]/.test(s)) diLink++;
        else if (s === "</a>") diLink--;
        else if (i % 2 === 0 && diParagraf > 0 && !diLink && pola.test(s)) {
          const m = pola.exec(s);
          bagian.splice(i, 1, s.slice(0, m.index), `<a href="/${x.slug}">`, m[0], "</a>", s.slice(m.index + m[0].length));
          jumlah++;
          break cari;
        }
      }
    }
  }
  return bagian.join("");
}

for (const a of daftar) {
  const lain = terkait(a);
  let isiArtikel = sisipkanLink(a.isi, a, lain);
  // Satu "Baca juga" di tengah artikel, sebelum subjudul kedua
  const posisi = [...isiArtikel.matchAll(/<h2>/g)][1]?.index;
  if (lain.length && posisi !== undefined)
    isiArtikel = isiArtikel.slice(0, posisi) + `<p class="sisip">Baca juga: <a href="/${lain[0].slug}">${esc(lain[0].judul)}</a></p>\n` + isiArtikel.slice(posisi);
  const figur = a.foto ? `<figure class="foto"><img src="${esc(a.foto.besar)}" alt="${esc("Ilustrasi: " + a.judul)}" width="800" height="553" fetchpriority="high" decoding="async"><figcaption>Foto: <a href="${esc(a.foto.link)}" rel="noopener">${esc(a.foto.kredit || "Fotografer")}</a> di <a href="https://www.pexels.com" rel="noopener">Pexels</a></figcaption></figure>\n` : "";
  writeFileSync(`public/${a.f}`, halaman({ judul: a.judul, judulTab: a.judulTab, deskripsi: a.deskripsi, path: "/" + a.slug, jenis: "article", gambar: a.foto ? mutlak(a.foto.besar) : undefined,
    remah: [[a.kategori, "/" + slugKat(a.kategori)], [a.judul, "/" + a.slug]],
    isi: `<p class="remah"><a href="/">Beranda</a> / <a href="/${slugKat(a.kategori)}">${a.kategori}</a></p>
<article><h1>${esc(a.judul)}</h1>\n${figur}${isiArtikel}</article>` +
      (lain.length ? `\n<section><h2>Baca juga</h2><ul>${lain.map(x => `<li><a href="/${x.slug}">${esc(x.judul)}</a></li>`).join("")}</ul></section>` : "") }));
}

const kartu = l => `<ul class="daftar">\n${l.map((a, i) => a.foto
  ? `<li class="bf"><a href="/${a.slug}"><img src="${esc(a.foto.kecil)}" alt="" width="400" height="277"${i < 2 ? "" : ' loading="lazy"'} decoding="async"><div><h2>${esc(a.judul)}</h2><p>${esc(a.deskripsi)}</p></div></a></li>`
  : `<li><a href="/${a.slug}"><h2>${esc(a.judul)}</h2><p>${esc(a.deskripsi)}</p></a></li>`).join("\n")}\n</ul>`;
const terisi = KATEGORI.filter(k => daftar.some(a => a.kategori === k));

// Chip "Semua" + kategori + kotak cari. aktif = nama kategori, atau null untuk "Semua"
const bar = aktif => !terisi.length ? "" : `<div class="bar"><p class="kategori">` +
  `<a href="/"${aktif === null ? ' aria-current="page"' : ""}>Semua</a>` +
  terisi.map(k => `<a href="/${slugKat(k)}"${k === aktif ? ' aria-current="page"' : ""}>${k}</a>`).join("") + `</p>` +
  `<form class="cari" role="search" action="/" method="get"><input type="search" id="q" name="q" placeholder="Cari artikel…" aria-label="Cari artikel" autocomplete="off" enterkeyhint="search"></form></div>`;

// Indeks pencarian: judul, deskripsi, subjudul, dan 30 kata paling sering di isi artikel
const norm = s => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
const polos = s => s.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
const STOP = new Set(("dan yang di ke dari untuk pada dengan atau ini itu adalah juga karena sebagai dalam akan bisa lebih tidak saat agar jika harus " +
  "serta oleh sudah para secara setiap hal antara dapat yaitu sebuah seperti namun hingga sangat maka kamu sebelum setelah ketika lalu masih " +
  "banyak beberapa semua sering tetapi bahwa dua tiga satu kita kami mereka dia nya lain lainnya tersebut membuat menjadi memiliki melakukan").split(" "));
function kunci(isi) {
  const hitung = new Map();
  for (const w of norm(polos(isi)).split(/[^a-z0-9]+/)) {
    if (w.length < 3 || STOP.has(w) || UMUM.has(w) || /^\d+$/.test(w)) continue;
    hitung.set(w, (hitung.get(w) || 0) + 1);
  }
  return [...hitung].sort((x, y) => y[1] - x[1] || x[0].localeCompare(y[0])).slice(0, 30).map(x => x[0]).join(" ");
}
writeFileSync("public/cari.json", JSON.stringify(daftar.map(a => ({
  u: "/" + a.slug, j: a.judul, d: a.deskripsi, k: a.kategori, n: a.nomor, i: a.foto ? a.foto.kecil : "",
  h: [...a.isi.matchAll(/<h[23][^>]*>([\s\S]*?)<\/h[23]>/gi)].map(m => polos(m[1])).join(" "), w: kunci(a.isi) }))));

const SKRIP_CARI = String.raw`(function(){
var q=document.getElementById('q'),a=document.getElementById('daftar'),h=document.getElementById('hasil');
if(!q||!a||!h)return;
var data=null,muat=null,SUF=['nya','an','kan','i','lah','kah'];
function norm(s){return String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'');}
function kata(s){return norm(s).split(/[^a-z0-9]+/).filter(Boolean);}
function cocok(ws,t){for(var i=0;i<ws.length;i++){var w=ws[i];if(w===t)return true;if(w.indexOf(t)===0){if(t.length>=4)return true;if(SUF.indexOf(w.slice(t.length))>-1)return true;}}return false;}
function siap(){
  if(data)return Promise.resolve();
  if(!muat)muat=fetch('/cari.json').then(function(r){return r.json();}).then(function(d){
    d.forEach(function(x){x.a=kata(x.j);x.b=kata(x.d+' '+x.h);x.c=kata(x.w);});data=d;
  }).catch(function(){muat=null;throw 0;});
  return muat;
}
function pesan(teks){h.textContent='';var p=document.createElement('p');p.className='info';p.textContent=teks;h.appendChild(p);return p;}
function cari(){
  var s=q.value.trim(),t=kata(s);
  if(!t.length){h.hidden=true;a.hidden=false;return;}
  siap().then(function(){
    if(q.value.trim()!==s)return;
    var res=[];
    data.forEach(function(x){var sk=0;for(var i=0;i<t.length;i++){var v=cocok(x.a,t[i])?3:cocok(x.b,t[i])?2:cocok(x.c,t[i])?1:0;if(!v){sk=0;break;}sk+=v;}if(sk)res.push([sk,x]);});
    res.sort(function(m,n){return n[0]-m[0]||n[1].n-m[1].n;});
    var p=pesan(res.length?res.length+' artikel untuk "'+s+'"':'Tidak ada artikel untuk "'+s+'".');
    if(res.length){
      var ul=document.createElement('ul');ul.className='daftar';
      res.forEach(function(r){var x=r[1],li=document.createElement('li'),l=document.createElement('a'),e=document.createElement('h2'),d=document.createElement('p'),w=l;
        l.href=x.u;e.textContent=x.j;d.textContent=x.d;
        if(x.i){li.className='bf';var im=document.createElement('img');im.src=x.i;im.alt='';im.width=400;im.height=277;im.loading='lazy';l.appendChild(im);w=document.createElement('div');l.appendChild(w);}
        w.appendChild(e);w.appendChild(d);li.appendChild(l);ul.appendChild(li);});
      h.appendChild(ul);
    }else{
      var l2=document.createElement('a');l2.href='/';l2.textContent=' Lihat semua artikel';p.appendChild(l2);
    }
    a.hidden=true;h.hidden=false;
  }).catch(function(){pesan('Pencarian belum bisa dipakai. Muat ulang halaman.');a.hidden=true;h.hidden=false;});
}
q.addEventListener('input',cari);
q.addEventListener('focus',function(){siap().catch(function(){});});
if(q.form)q.form.addEventListener('submit',function(e){e.preventDefault();cari();});
var m=/[?&]q=([^&]*)/.exec(location.search);
if(m){try{q.value=decodeURIComponent(m[1].replace(/\+/g,' '));cari();}catch(e){}}
})();`;
const daftarHtml = l => `<div id="daftar">${kartu(l)}</div><div id="hasil" hidden></div><script>${SKRIP_CARI}</script>`;
for (const k of terisi) {
  writeFileSync(`public/${slugKat(k)}.html`, halaman({ judul: `Artikel ${k}`, path: "/" + slugKat(k), remah: [[k, "/" + slugKat(k)]],
    deskripsi: `Kumpulan ${C.jenis} ${k.toLowerCase()} dari ${NAMA} untuk pemilik kendaraan di Indonesia.`,
    isi: `<h1>Artikel ${k}</h1>\n${bar(k)}\n${daftarHtml(daftar.filter(a => a.kategori === k))}` }));
}
writeFileSync("public/index.html", halaman({ judul: `${NAMA}: ${SLOGAN}`,
  deskripsi: C.deskripsi,
  path: "/", isi: `<h1>${SLOGAN}</h1>\n${bar(null)}\n${daftar.length ? daftarHtml(daftar) : "<p>Artikel pertama segera terbit.</p>"}` }));

writeFileSync("public/tentang.html", halaman({ judul: `Tentang ${NAMA}`, path: "/tentang",
  deskripsi: `Tentang ${NAMA} dan cara artikelnya dibuat.`,
  isi: `<h1>Tentang kami</h1><p>${NAMA} adalah ${C.pendukung} <a href="${INDUK}">Rodapedia.com</a>, situs jual beli kendaraan dan sparepart.</p><p>Artikel ${C.diSini} disusun secara otomatis dengan bantuan AI dan tidak selalu diperiksa sebelum terbit. ${C.peringatan}</p><p>Untuk menghubungi kami atau melaporkan kekeliruan, kunjungi <a href="${INDUK}">Rodapedia.com</a>.</p>` }));

writeFileSync("public/privasi.html", halaman({ judul: `Kebijakan Privasi ${NAMA}`, path: "/privasi",
  deskripsi: `Kebijakan privasi ${NAMA}.`,
  isi: `<h1>Kebijakan privasi</h1><p>${C.ini} tidak menyediakan akun atau formulir dan tidak meminta data pribadi Anda.</p><p>Web ini dihosting di Cloudflare, yang dapat mencatat data teknis seperti alamat IP untuk keamanan dan penyajian halaman.</p><p>Jika nanti memakai iklan atau alat statistik, halaman ini akan diperbarui.</p>` }));

writeFileSync("public/404.html", halaman({ judul: "Halaman tidak ditemukan", path: "/404", index: false,
  deskripsi: "Halaman tidak ditemukan.", isi: `<h1>Halaman tidak ditemukan</h1><p><a href="/">Kembali ke daftar artikel</a></p>` }));

const urls = ["/", "/tentang", "/privasi", ...terisi.map(k => "/" + slugKat(k)), ...daftar.map(a => "/" + a.slug)];
const gambarDi = new Map(daftar.filter(a => a.foto).map(a => ["/" + a.slug, mutlak(a.foto.besar)]));
writeFileSync("public/sitemap.xml", `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n${urls.map(u => `<url><loc>${SITE}${u}</loc>${gambarDi.has(u) ? `<image:image><image:loc>${esc(gambarDi.get(u))}</image:loc></image:image>` : ""}</url>`).join("\n")}\n</urlset>\n`);
writeFileSync("public/robots.txt", `User-agent: *\nAllow: /\n\nSitemap: ${SITE}/sitemap.xml\n`);
console.log(`Selesai: ${daftar.length} artikel. Foto: ${unduhan} tersimpan, ${tautan} lewat tautan Pexels, ${daftar.length - berfoto.length} tanpa foto. Foto otomatis dari judul: ${otomatis}.`);
