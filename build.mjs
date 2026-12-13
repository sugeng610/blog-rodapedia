// Menyusun web: halaman artikel, daftar artikel, sitemap, robots.txt.
// Dijalankan otomatis oleh Cloudflare setiap ada perubahan di GitHub.
import { readFileSync, writeFileSync, readdirSync } from "node:fs";

const SITE = "https://blog.rodapedia.com";
const INDUK = "https://rodapedia.com";
const NAMA = "Blog Rodapedia";
const SLOGAN = "Panduan membeli dan merawat kendaraan";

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
        return /^https:\/\/(www\.|blog\.)?rodapedia\.com(\/|$)/.test(href) ? `<a href="${esc(href)}">` : "<a>";
      }
      return `<${tutup}${tag}>`;
    });
}

function halaman({ judul, deskripsi, path, isi, jenis = "website", index = true }) {
  const url = SITE + path;
  const data = { "@context": "https://schema.org", "@type": jenis === "article" ? "Article" : "WebPage",
    headline: judul, description: deskripsi, url, publisher: { "@type": "Organization", name: "Rodapedia", url: INDUK } };
  return `<!DOCTYPE html>
<html lang="id">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(judul)}</title>
<meta name="description" content="${esc(deskripsi)}">
${index ? `<link rel="canonical" href="${url}">` : '<meta name="robots" content="noindex">'}
<meta property="og:title" content="${esc(judul)}">
<meta property="og:description" content="${esc(deskripsi)}">
<meta property="og:type" content="${jenis}">
<meta property="og:url" content="${url}">
<link rel="icon" type="image/png" href="/favicon.png">
<link rel="stylesheet" href="/style.css">
<script type="application/ld+json">${JSON.stringify(data).replace(/</g, "\\u003c")}</script>
</head>
<body>
<header><div class="wrap">
<a class="logo" href="/"><img src="/logo.png" alt="${NAMA}" height="32"></a>
<nav><a href="/">Artikel</a><a href="/tentang">Tentang</a><a href="${INDUK}">Jual Beli</a></nav>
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
  daftar.push({ slug, judul, deskripsi, nomor });
  writeFileSync(`public/${f}`, halaman({ judul, deskripsi, path: "/" + slug, jenis: "article",
    isi: `<article><h1>${esc(judul)}</h1>\n${isi}</article>` }));
}
daftar.sort((a, b) => b.nomor - a.nomor);

const kartu = daftar.map(a => `<li><a href="/${a.slug}"><h2>${esc(a.judul)}</h2><p>${esc(a.deskripsi)}</p></a></li>`).join("\n");
writeFileSync("public/index.html", halaman({ judul: `${NAMA}: ${SLOGAN}`,
  deskripsi: "Panduan praktis membeli, merawat, dan menjual motor, mobil, serta sparepart untuk pemilik kendaraan di Indonesia.",
  path: "/", isi: `<h1>${SLOGAN}</h1>\n${daftar.length ? `<ul class="daftar">\n${kartu}\n</ul>` : "<p>Artikel pertama segera terbit.</p>"}` }));

writeFileSync("public/tentang.html", halaman({ judul: `Tentang ${NAMA}`, path: "/tentang",
  deskripsi: "Tentang Blog Rodapedia dan cara artikelnya dibuat.",
  isi: `<h1>Tentang kami</h1><p>${NAMA} adalah blog pendukung <a href="${INDUK}">Rodapedia.com</a>, situs jual beli kendaraan dan sparepart.</p><p>Artikel di blog ini disusun secara otomatis dengan bantuan AI dan tidak selalu diperiksa sebelum terbit. Gunakan sebagai panduan umum. Untuk urusan rem, mesin, dan kelistrikan, periksakan kendaraan ke bengkel dan ikuti buku manual.</p><p>Untuk menghubungi kami atau melaporkan kekeliruan, kunjungi <a href="${INDUK}">Rodapedia.com</a>.</p>` }));

writeFileSync("public/privasi.html", halaman({ judul: `Kebijakan Privasi ${NAMA}`, path: "/privasi",
  deskripsi: "Kebijakan privasi Blog Rodapedia.",
  isi: `<h1>Kebijakan privasi</h1><p>Blog ini tidak menyediakan akun atau formulir dan tidak meminta data pribadi Anda.</p><p>Web ini dihosting di Cloudflare, yang dapat mencatat data teknis seperti alamat IP untuk keamanan dan penyajian halaman.</p><p>Jika nanti memakai iklan atau alat statistik, halaman ini akan diperbarui.</p>` }));

writeFileSync("public/404.html", halaman({ judul: "Halaman tidak ditemukan", path: "/404", index: false,
  deskripsi: "Halaman tidak ditemukan.", isi: `<h1>Halaman tidak ditemukan</h1><p><a href="/">Kembali ke daftar artikel</a></p>` }));

const urls = ["/", "/tentang", "/privasi", ...daftar.map(a => "/" + a.slug)];
writeFileSync("public/sitemap.xml", `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map(u => `<url><loc>${SITE}${u}</loc></url>`).join("\n")}\n</urlset>\n`);
writeFileSync("public/robots.txt", `User-agent: *\nAllow: /\n\nSitemap: ${SITE}/sitemap.xml\n`);
console.log(`Selesai: ${daftar.length} artikel.`);
