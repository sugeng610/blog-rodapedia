// Menyusun web: halaman artikel, daftar artikel, sitemap, robots.txt.
// Dijalankan otomatis oleh Cloudflare setiap ada perubahan di GitHub.
import { readFileSync, writeFileSync, readdirSync } from "node:fs";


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
const MENU = [["blog", "Blog"], ["adumekanik", "Adu Mekanik"], ["sejarah", "Sejarah"]];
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

function halaman({ judul, deskripsi, path, isi, jenis = "website", index = true, judulTab, remah }) {
  const url = SITE + path;
  const data = { "@context": "https://schema.org", "@type": jenis === "article" ? "Article" : "WebPage",
    headline: judul, description: deskripsi, url, publisher: { "@type": "Organization", name: "Rodapedia", url: INDUK } };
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
<link rel="icon" type="image/png" href="/favicon.png">
<link rel="stylesheet" href="/style.css">
<style>nav{display:flex;flex-wrap:wrap;gap:2px 14px;align-items:center}nav a{margin:0}nav a[aria-current]{color:#fbbf24;font-weight:700}@media(max-width:420px){nav{gap:2px 10px}nav a{font-size:.85rem}}</style>
<script type="application/ld+json">${JSON.stringify(data).replace(/</g, "\\u003c")}</script>
${remah ? `<script type="application/ld+json">${JSON.stringify({ "@context": "https://schema.org", "@type": "BreadcrumbList",
  itemListElement: [["Beranda", "/"], ...remah].map(([name, u], i) => ({ "@type": "ListItem", position: i + 1, name, item: SITE + u })) }).replace(/</g, "\\u003c")}</script>` : ""}
</head>
<body>
<header><div class="wrap">
<a class="logo" href="/"><img src="/logo.png" alt="${NAMA}" height="32">${C.label ? `<span>${C.label}</span>` : ""}</a>
<nav>${MENU.map(([k, n]) => k === KUNCI ? `<a href="/" aria-current="page">${n}</a>` : `<a href="https://${k}.rodapedia.com">${n}</a>`).join("")}<a href="/tentang">Tentang</a><a href="${INDUK}">Jual Beli</a></nav>
</div></header>
<main class="wrap">
${isi}
<aside class="ajakan"><p>Cari atau jual kendaraan dan sparepart?</p><a class="tombol" href="${INDUK}">Buka Rodapedia.com</a></aside>
</main>
<footer><div class="wrap"><a href="/tentang">Tentang</a><a href="/privasi">Privasi</a><a href="${INDUK}">Rodapedia.com</a></div></footer>
</body>
</html>`;
}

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
  daftar.push({ f, slug, judul, judulTab, deskripsi, nomor, kategori, isi });
}
daftar.sort((a, b) => b.nomor - a.nomor);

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
  writeFileSync(`public/${a.f}`, halaman({ judul: a.judul, judulTab: a.judulTab, deskripsi: a.deskripsi, path: "/" + a.slug, jenis: "article",
    remah: [[a.kategori, "/" + slugKat(a.kategori)], [a.judul, "/" + a.slug]],
    isi: `<p class="remah"><a href="/">Beranda</a> / <a href="/${slugKat(a.kategori)}">${a.kategori}</a></p>
<article><h1>${esc(a.judul)}</h1>\n${isiArtikel}</article>` +
      (lain.length ? `\n<section><h2>Baca juga</h2><ul>${lain.map(x => `<li><a href="/${x.slug}">${esc(x.judul)}</a></li>`).join("")}</ul></section>` : "") }));
}

const kartu = l => `<ul class="daftar">\n${l.map(a => `<li><a href="/${a.slug}"><h2>${esc(a.judul)}</h2><p>${esc(a.deskripsi)}</p></a></li>`).join("\n")}\n</ul>`;
const terisi = KATEGORI.filter(k => daftar.some(a => a.kategori === k));
const menu = terisi.length ? `<p class="kategori">${terisi.map(k => `<a href="/${slugKat(k)}">${k}</a>`).join("")}</p>` : "";
for (const k of terisi) {
  writeFileSync(`public/${slugKat(k)}.html`, halaman({ judul: `Artikel ${k}`, path: "/" + slugKat(k), remah: [[k, "/" + slugKat(k)]],
    deskripsi: `Kumpulan ${C.jenis} ${k.toLowerCase()} dari ${NAMA} untuk pemilik kendaraan di Indonesia.`,
    isi: `<h1>Artikel ${k}</h1>\n${menu}\n${kartu(daftar.filter(a => a.kategori === k))}` }));
}
writeFileSync("public/index.html", halaman({ judul: `${NAMA}: ${SLOGAN}`,
  deskripsi: C.deskripsi,
  path: "/", isi: `<h1>${SLOGAN}</h1>\n${menu}\n${daftar.length ? kartu(daftar) : "<p>Artikel pertama segera terbit.</p>"}` }));

writeFileSync("public/tentang.html", halaman({ judul: `Tentang ${NAMA}`, path: "/tentang",
  deskripsi: `Tentang ${NAMA} dan cara artikelnya dibuat.`,
  isi: `<h1>Tentang kami</h1><p>${NAMA} adalah ${C.pendukung} <a href="${INDUK}">Rodapedia.com</a>, situs jual beli kendaraan dan sparepart.</p><p>Artikel ${C.diSini} disusun secara otomatis dengan bantuan AI dan tidak selalu diperiksa sebelum terbit. ${C.peringatan}</p><p>Untuk menghubungi kami atau melaporkan kekeliruan, kunjungi <a href="${INDUK}">Rodapedia.com</a>.</p>` }));

writeFileSync("public/privasi.html", halaman({ judul: `Kebijakan Privasi ${NAMA}`, path: "/privasi",
  deskripsi: `Kebijakan privasi ${NAMA}.`,
  isi: `<h1>Kebijakan privasi</h1><p>${C.ini} tidak menyediakan akun atau formulir dan tidak meminta data pribadi Anda.</p><p>Web ini dihosting di Cloudflare, yang dapat mencatat data teknis seperti alamat IP untuk keamanan dan penyajian halaman.</p><p>Jika nanti memakai iklan atau alat statistik, halaman ini akan diperbarui.</p>` }));

writeFileSync("public/404.html", halaman({ judul: "Halaman tidak ditemukan", path: "/404", index: false,
  deskripsi: "Halaman tidak ditemukan.", isi: `<h1>Halaman tidak ditemukan</h1><p><a href="/">Kembali ke daftar artikel</a></p>` }));

const urls = ["/", "/tentang", "/privasi", ...terisi.map(k => "/" + slugKat(k)), ...daftar.map(a => "/" + a.slug)];
writeFileSync("public/sitemap.xml", `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map(u => `<url><loc>${SITE}${u}</loc></url>`).join("\n")}\n</urlset>\n`);
writeFileSync("public/robots.txt", `User-agent: *\nAllow: /\n\nSitemap: ${SITE}/sitemap.xml\n`);
console.log(`Selesai: ${daftar.length} artikel.`);
