// Builds the furstmedia.live site into ./site (what gets uploaded to Cloudflare Pages).
//   node tools/build.mjs
// - Wraps each src/pages/*.html body in the shared top bar, drop-down menu and footer.
// - Copies static/ (styles, icons, verification file) to the site root.
// - Copies the Story Behind the Story site from C:/Users/furst/harvey-radio/website into /story/,
//   rewriting its root links (/blog/, /style.css, /#episodes ...) to live under /story/.
//   Its comments API stays at /api/ and keeps using the same D1 database.
// - Writes the Pages worker (_worker.js/): old Story addresses redirect to /story/..., /api/ -> comments.
// Kupuna Tech Hui is NOT built here: Cloudflare sends furstmedia.live/kupuna* to the kupuna-tech-hui Worker.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import crypto from "node:crypto";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT = path.join(ROOT, "site");
const STORY_SRC = process.env.STORY_SRC || "C:/Users/furst/harvey-radio/website";
const SITE = "https://furstmedia.live";
const PHONE = "808-756-5848";
const EMAIL = "admin@furstmedia.live";
const YT = "https://www.youtube.com/@furstmedia1954";

// ---- the menu (edit here; every page picks it up) ----
const MENU = [
  { title: "AI for Business", items: [
    ["Local AI Help", "/ai/"],
    ["Websites & Automation", "/ai/websites/"],
    ["Island Pricing", "/ai/pricing/"],
  ]},
  { title: "HighLevel Marketing", items: [
    ["What HighLevel Does", "/highlevel/"],
    ["Done-For-You Setup", "/highlevel/setup/"],
    ["Training & Coaching", "/highlevel/training/"],
  ]},
  { title: "Story Behind the Story", items: [
    ["Latest Videos", "/videos/"],
    ["Blog", "/story/blog/"],
    ["YouTube Channel", YT],
  ]},
  { title: "Kupuna Tech Hui", items: [
    ["About the Hui", "/kupuna/"],
    ["Workshops", "/kupuna/zoom"],
    ["Sign Up", "/kupuna/#signup"],
  ]},
  { title: "Labs for Everyone", items: [
    ["All Lab Videos", "/labs/"],
    ["Ask a Tech Question", "/contact/#tech"], // the #tech keeps About (not Labs) lit on the contact page
  ]},
  { title: "About", items: [
    ["Meet James", "/about/"],
    ["Contact", "/contact/"],
  ]},
];

// ---- pages: [source file, url path, title, description] ----
const PAGES = [
  ["home.html", "/", "Furst Media Live — Local AI & Marketing for Big Island Small Businesses",
    "Big-business AI and HighLevel marketing skills for Puna and Hilo small businesses, at local island prices."],
  ["ai.html", "/ai/", "Local AI Help for Small Businesses | Furst Media Live",
    "Hands-on AI help for Pāhoa, Keaʻau and Hilo businesses: review replies, quotes, follow-up and posts. Free 30-minute sit-down."],
  ["ai-websites.html", "/ai/websites/", "Websites & Automation for Big Island Businesses | Furst Media Live",
    "Fast, simple websites and automations for Puna, Hilo and Big Island small businesses, built and looked after locally from Pāhoa, Hawaiʻi."],
  ["ai-pricing.html", "/ai/pricing/", "Island Pricing | Furst Media Live",
    "Island-friendly pricing for AI help, websites and HighLevel marketing. Ask for a free quote."],
  ["highlevel.html", "/highlevel/", "What HighLevel Does for Small Businesses | Furst Media Live",
    "HighLevel puts leads, follow-up, booking, reviews and texting in one place. Local HighLevel setup and coaching for Big Island small businesses."],
  ["highlevel-setup.html", "/highlevel/setup/", "Done-For-You HighLevel Setup | Furst Media Live",
    "Let Furst Media Live set up HighLevel for your business: funnels, forms, calendars and automations."],
  ["highlevel-training.html", "/highlevel/training/", "HighLevel Training & Coaching | Furst Media Live",
    "Learn to run HighLevel yourself with patient, plain-English coaching from Furst Media Live in Pāhoa, Hawaiʻi."],
  ["videos.html", "/videos/", "Latest Videos — Story Behind the Story | Furst Media Live",
    "The newest episodes of Story Behind the Story: true history, told radio-style."],
  ["about.html", "/about/", "Meet James Furst | Furst Media Live",
    "Army medic, radio host, IT pro since 1980 — now bringing AI and marketing skills to Big Island businesses."],
  ["contact.html", "/contact/", "Contact & Free Quote | Furst Media Live",
    `Call ${PHONE} or email ${EMAIL} for a free quote on AI help, websites or HighLevel. Based in Pāhoa, serving Puna, Hilo and the Big Island.`],
];

const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");

function menuHtml(current) {
  const groups = MENU.map((g) => {
    // A group is "current" on its own pages and below them (e.g. /labs/<video>/ lights up Labs).
    const isCur = g.items.some(([, href]) => href === current || (href.length > 1 && !href.startsWith("http") && current.startsWith(href)));
    const links = g.items.map(([label, href]) => {
      const ext = href.startsWith("http");
      return `<li><a href="${href}"${href === current ? ' aria-current="page"' : ""}${ext ? ' target="_blank" rel="noopener"' : ""}>${esc(label)}${ext ? " ↗" : ""}</a></li>`;
    }).join("");
    return `<li><button class="top${isCur ? " current" : ""}" aria-haspopup="true" aria-expanded="false">${esc(g.title)}</button><ul class="drop">${links}</ul></li>`;
  }).join("");
  return `<nav class="menubar" aria-label="Main menu"><button class="menu-toggle" aria-expanded="false">☰ Menu</button><ul>${groups}</ul></nav>`;
}

// ---- structured data (schema.org JSON-LD): tells Google who/where the business is ----
const YOUTUBE_CHANNEL = "https://www.youtube.com/@furstmedia1954";
const BUSINESS = {
  "@type": "ProfessionalService",
  "@id": `${SITE}/#business`,
  name: "Furst Media Live",
  legalName: "FURSTMEDIA LIVE LLC",
  url: `${SITE}/`,
  logo: `${SITE}/icon-512.png`,
  image: `${SITE}/og-image.png`,
  description: "Big-business AI and HighLevel marketing skills for Puna and Hilo small businesses, at local island prices. Free how-to and safety videos, paid AI lessons and HighLevel setup.",
  telephone: "+1-808-756-5848",
  email: EMAIL,
  address: { "@type": "PostalAddress", addressLocality: "Pāhoa", addressRegion: "HI", postalCode: "96778", addressCountry: "US" },
  areaServed: ["Pāhoa, HI", "Keaʻau, HI", "Hilo, HI", "Puna District, HI", "Hawaiʻi County, HI"].map((name) => ({ "@type": "Place", name })),
  founder: { "@type": "Person", name: "James Furst", url: `${SITE}/about/` },
  knowsAbout: ["Artificial intelligence for small business", "HighLevel CRM", "Marketing automation", "Small business websites", "Computer safety"],
  sameAs: [
    YOUTUBE_CHANNEL,
    "https://www.facebook.com/profile.php?id=61597556348294",
    "https://www.instagram.com/furstmedialive1/",
  ],
};
const ldJson = (items) => `<script type="application/ld+json">${JSON.stringify({ "@context": "https://schema.org", "@graph": items }).replace(/</g, "\\u003c")}</script>`;

function layout({ title, desc, url, body, image, schema = [] }) {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${SITE}${url}">
<meta property="og:type" content="website">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${SITE}${url}">
${image ? `<meta property="og:image" content="${SITE}${image}">
<meta property="og:image:width" content="1280">
<meta property="og:image:height" content="720">
<meta property="og:image:alt" content="${esc(title)}">` : `<meta property="og:image" content="${SITE}/og-image.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="The Furst Media .Live logo: Big-business AI and marketing skills at local island prices">`}
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="/favicon-48.png" type="image/png" sizes="48x48">
<link rel="icon" href="/favicon.ico" sizes="16x16 32x32 48x48">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Oswald:wght@500;600;700&display=swap">
<link rel="stylesheet" href="/styles.css">
${ldJson([BUSINESS, ...schema])}
</head>
<body>
<a class="skip" href="#main">Skip to content</a>
<header class="topbar">
  <a class="brand" href="/"><img src="/logo-160.png" width="160" height="160" alt=""><b>FURST MEDIA <span>.LIVE</span></b><small>Pāhoa, Hawaiʻi</small></a>
  <span class="spacer"></span>
  <a class="btn btn-sun" href="/contact/">Get a Free Quote</a>
</header>
${menuHtml(url)}
<main id="main">
${body.trim()}
</main>
<footer class="foot">
  <span>© ${new Date().getFullYear()} FURSTMEDIA LIVE LLC · Pāhoa, Hawaiʻi</span>
  <span><a href="tel:+18087565848">${PHONE}</a> · <a href="mailto:${EMAIL}">${EMAIL}</a></span>
</footer>
<script src="/nav.js" defer></script>
</body>
</html>
`;
}

function fill(text) {
  return text.replaceAll("{{PHONE}}", PHONE).replaceAll("{{EMAIL}}", EMAIL).replaceAll("{{YT}}", YT);
}

function copyDir(src, dest, filter = () => true) {
  fs.mkdirSync(dest, { recursive: true });
  for (const e of fs.readdirSync(src, { withFileTypes: true })) {
    const s = path.join(src, e.name), d = path.join(dest, e.name);
    if (!filter(s, e)) continue;
    if (e.isDirectory()) copyDir(s, d, filter); else fs.copyFileSync(s, d);
  }
}

// Slim "back to the main site" bar for pages that keep their own design (same one the Kupuna Hui pages use).
const HOME_STRIP = `<nav class="fm-strip" aria-label="Furst Media .Live"><a href="/"><img src="/logo-160.png" width="28" height="28" alt=""> Furst Media .Live home</a></nav>
<style>.fm-strip{background:#0a2350;border-bottom:3px solid #f2b632;padding:.35rem 1rem;font:600 1rem/1.4 system-ui,sans-serif}.fm-strip a{color:#8fd0f5;text-decoration:none;display:inline-flex;align-items:center;gap:.5rem}.fm-strip a:hover,.fm-strip a:focus{color:#f2b632;text-decoration:underline}@media print{.fm-strip{display:none}}</style>`;

// Story pages used root paths; move them under /story/ (but leave /api/ alone).
function rewriteStory(html) {
  return html
    .replace(/(href|src|action)="\/(?!\/|api\/|story\/)/g, '$1="/story/')
    .replace(/(["'(])https:\/\/furstmedia\.live\/(?!api\/|story\/|kupuna)/g, "$1https://furstmedia.live/story/")
    .replace(/\bjim@furstmedia\.live\b/g, EMAIL) // one public contact address site-wide
    // Last, so the link-rewriting above can't turn its href="/" into /story/.
    .replace(/<body>/, `<body>\n${HOME_STRIP}`);
}

// ---------------- build ----------------
fs.rmSync(OUT, { recursive: true, force: true }); // only ever ./site, which this script owns
fs.mkdirSync(OUT, { recursive: true });
copyDir(path.join(ROOT, "static"), OUT);

for (const [file, url, title, desc] of PAGES) {
  const body = fill(fs.readFileSync(path.join(ROOT, "src/pages", file), "utf8"));
  const dir = path.join(OUT, url);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, "index.html"), layout({ title, desc, url, body }));
}

// ---- Furst Media Live Labs for Everyone: /labs/ (newest video) + /labs/<slug>/ per video ----
// The list is labs/videos.json (newest first); the MP4s and thumbnails live in labs/media/ (not in git).
const LABS = JSON.parse(fs.readFileSync(path.join(ROOT, "labs/videos.json"), "utf8")).videos;
const LABS_MEDIA = path.join(ROOT, "labs/media");
const PAGES_FILE_LIMIT = 25 * 1024 * 1024; // Cloudflare Pages refuses files over 25 MiB
const labUrls = [];
// Media addresses carry a short fingerprint of the file (?v=...), so a re-rendered video or thumbnail
// with the same name is fetched fresh instead of the old copy browsers and Cloudflare have cached.
const media = (slug, ext) => {
  const hash = crypto.createHash("sha1").update(fs.readFileSync(path.join(LABS_MEDIA, `${slug}.${ext}`))).digest("hex").slice(0, 10);
  return `/labs/media/${slug}.${ext}?v=${hash}`;
};
fs.mkdirSync(path.join(OUT, "labs/media"), { recursive: true });
for (const v of LABS) {
  for (const ext of v.youtube ? ["jpg"] : ["mp4", "jpg"]) {
    const src = path.join(LABS_MEDIA, `${v.slug}.${ext}`);
    if (!fs.existsSync(src)) throw new Error(`Labs: missing ${src}`);
    if (fs.statSync(src).size > PAGES_FILE_LIMIT) throw new Error(`Labs: ${src} is over 25 MB. Put it on YouTube and use "youtube": "<id>" instead.`);
    fs.copyFileSync(src, path.join(OUT, "labs/media", `${v.slug}.${ext}`));
  }
}
function labsBody(v) {
  const player = v.youtube
    ? `<iframe src="https://www.youtube-nocookie.com/embed/${encodeURIComponent(v.youtube)}" title="${esc(v.title)}" loading="lazy" allow="encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe>`
    : `<video controls preload="metadata" playsinline poster="${media(v.slug, "jpg")}"><source src="${media(v.slug, "mp4")}" type="video/mp4">Your browser can't play this video. <a href="${media(v.slug, "mp4")}">Download it</a> instead.</video>`;
  // Episode picker across the top of the panel (newest first). "Safe Computing · Episode 3" -> "Episode 3".
  // The newest LABS_TABS episodes are tabs; older ones sit in a "More videos" drop-down as the last tile,
  // so the row stays one line however many episodes there are.
  const LABS_TABS = 4;
  const item = (o) => {
    const ep = o.series.split("·").pop().trim();
    return `<li><a href="/labs/${o.slug}/"${o.slug === v.slug ? ' aria-current="page"' : ""}><small>${esc(ep)} · ${esc(o.length)}</small><b>${esc(o.title)}</b></a></li>`;
  };
  const older = LABS.slice(LABS_TABS);
  const here = older.find((o) => o.slug === v.slug);   // viewing an older episode: the More tile names it
  const more = older.length
    ? `<li class="labs-more"><details>
        <summary${here ? ' aria-current="page"' : ""}><small>${here ? esc(here.series.split("·").pop().trim()) + " · " + esc(here.length) : `${older.length} older`}</small><b>${here ? esc(here.title) : "More videos"}</b></summary>
        <ul>${older.map(item).join("")}</ul>
      </details></li>`
    : "";
  const list = LABS.slice(0, LABS_TABS).map(item).join("") + more;
  return `<section class="labs split">
  <nav class="labs-eps" aria-label="All lab videos">
    <p class="labs-tag">Furst Media Live Labs <span>for Everyone</span></p>
    <ul class="labs-list">${list}</ul>
  </nav>
  <div class="labs-info">
    <p class="eyebrow">${esc(v.series)} · ${esc(v.length)}</p>
    <h1>${esc(v.title)}</h1>
    <p class="lead">${esc(v.summary)}</p>
    <ul class="labs-points">${v.points.map((p) => `<li>${esc(p)}</li>`).join("")}</ul>
    <p class="labs-ask">Free to watch and share. Stuck on something? <a href="/contact/">Ask a tech question</a>.</p>
  </div>
  <div class="media-col">
    <figure class="labs-player"><div class="video">${player}</div>${v.credit ? `<figcaption>${v.credit}</figcaption>` : ""}</figure>
  </div>
</section>`;
}
LABS.forEach((v, i) => {
  const pages = [[`/labs/${v.slug}/`, `${v.title} | Furst Media Live Labs for Everyone`]];
  if (i === 0) pages.push(["/labs/", "Furst Media Live Labs for Everyone — free how-to videos"]);
  // "2:42" -> "PT2M42S" (ISO 8601 duration, the format Google's video results expect)
  const [mm, ss] = v.length.split(":").map(Number);
  const video = {
    "@type": "VideoObject",
    name: v.title,
    description: v.summary,
    thumbnailUrl: `${SITE}${media(v.slug, "jpg")}`,
    uploadDate: `${v.date}T08:00:00-10:00`,
    duration: `PT${mm}M${ss}S`,
    ...(v.youtube ? { embedUrl: `https://www.youtube.com/embed/${v.youtube}` } : { contentUrl: `${SITE}${media(v.slug, "mp4")}` }),
    isAccessibleForFree: true,
    publisher: { "@id": `${SITE}/#business` },
  };
  for (const [url, title] of pages) {
    fs.mkdirSync(path.join(OUT, url), { recursive: true });
    fs.writeFileSync(path.join(OUT, url, "index.html"),
      layout({ title, desc: v.summary, url, body: labsBody(v), image: media(v.slug, "jpg"), schema: [video] }));
    labUrls.push(url);
  }
});

// 404 page in the new design
fs.writeFileSync(path.join(OUT, "404.html"), layout({
  title: "Page not found | Furst Media Live", desc: "That page isn't here.", url: "/404",
  body: `<section class="hero"><p class="eyebrow">404</p><h1>That page isn't here.</h1>
<p class="lead">It may have moved when the site was redesigned. Try the menu above, or head home.</p>
<div class="actions"><a class="btn btn-sun" href="/">Go to the home page</a><a class="btn btn-line" style="color:#fff;border-color:#fff" href="/story/">Story Behind the Story</a></div></section>`,
}));

// Story Behind the Story -> /story/
if (!fs.existsSync(STORY_SRC)) throw new Error(`Story site not found at ${STORY_SRC}`);
const storyOut = path.join(OUT, "story");
copyDir(STORY_SRC, storyOut, (s, e) => !(e.isFile() && ["_worker.js", "robots.txt", "sitemap.xml", "404.html"].includes(e.name) && path.dirname(s) === path.resolve(STORY_SRC)));
for (const f of walk(storyOut)) if (f.endsWith(".html")) fs.writeFileSync(f, rewriteStory(fs.readFileSync(f, "utf8")));
function* walk(d) { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) yield* walk(p); else yield p; } }

// Pages worker: the Story comments API (unchanged file) + redirects for old addresses.
const wdir = path.join(OUT, "_worker.js");
fs.mkdirSync(wdir, { recursive: true });
fs.copyFileSync(path.join(STORY_SRC, "_worker.js"), path.join(wdir, "comments.js"));
fs.copyFileSync(path.join(ROOT, "src/worker.js"), path.join(wdir, "index.js"));

// SEO files
// /kupuna/ pages are served by the kupuna-tech-hui Worker (a route on this zone), not by this build.
const urls = [...PAGES.map((p) => p[1]), ...labUrls, "/story/", "/story/blog/", "/story/comment/", "/kupuna/", "/kupuna/zoom", "/kupuna/checklist"];
const today = new Date().toISOString().slice(0, 10);
fs.writeFileSync(path.join(OUT, "sitemap.xml"),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
  urls.map((u) => `  <url><loc>${SITE}${u}</loc><lastmod>${today}</lastmod></url>`).join("\n") + `\n</urlset>\n`);
fs.writeFileSync(path.join(OUT, "robots.txt"), `User-agent: *\nDisallow: /story/admin/\nDisallow: /kupuna/api/\nSitemap: ${SITE}/sitemap.xml\n`);

console.log(`Built ${PAGES.length} pages + Story site -> ${OUT}`);
