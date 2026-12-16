// Cloudflare Pages worker for furstmedia.live (built into site/_worker.js/index.js).
// 1. Old Story Behind the Story addresses (before the Dec 2026 redesign) redirect to /story/...
// 2. /api/... goes to the Story comments API (comments.js, copied unchanged from harvey-radio/website).
// 3. Everything else is a static page.
// furstmedia.live/kupuna/* never reaches this worker: a Workers route sends it to kupuna-tech-hui.
// The exact route "furstmedia.live/kupuna" doesn't match once a query string is added
// (Facebook adds ?fbclid=... to every shared link), so that case lands here: send it on.
import comments from "./comments.js";

const MOVED = [
  ["/blog", "/story/blog"],
  ["/comment", "/story/comment"],
  ["/admin", "/story/admin"],
  ["/style.css", "/story/style.css"],
  ["/images/", "/story/images/"],
];

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const p = url.pathname;

    // www -> bare domain
    if (url.hostname === "www.furstmedia.live") {
      url.hostname = "furstmedia.live";
      return Response.redirect(url.toString(), 301);
    }

    if (p === "/kupuna") {
      url.pathname = "/kupuna/";
      return Response.redirect(url.toString(), 301);
    }

    for (const [from, to] of MOVED) {
      if (p === from || p.startsWith(from.endsWith("/") ? from : from + "/")) {
        url.pathname = to + p.slice(from.length);
        return Response.redirect(url.toString(), 301);
      }
    }

    if (p.startsWith("/api/")) return comments.fetch(request, env, ctx);
    if (p.startsWith("/labs/media/") && p.endsWith(".mp4")) return serveVideo(request, env);
    return env.ASSETS.fetch(request);
  },
};

// Labs videos: static assets come back whole (200) even when the browser asks for a byte range,
// and iPhone/iPad Safari won't play a video without proper 206 partial responses. Slice it here.
async function serveVideo(request, env) {
  const asset = await env.ASSETS.fetch(new Request(request.url, { method: "GET" }));
  if (!asset.ok) return asset;
  const headers = new Headers(asset.headers);
  headers.set("Accept-Ranges", "bytes");
  headers.set("Content-Type", "video/mp4");
  headers.set("Cache-Control", "public, max-age=86400");
  const range = request.headers.get("Range");
  if (!range) {
    return new Response(request.method === "HEAD" ? null : asset.body, { status: 200, headers });
  }
  const buf = await asset.arrayBuffer();
  const size = buf.byteLength;
  const m = /^bytes=(\d*)-(\d*)$/.exec(range.trim());
  let start, end;
  if (m && m[1] !== "") { start = Number(m[1]); end = m[2] !== "" ? Math.min(Number(m[2]), size - 1) : size - 1; }
  else if (m && m[2] !== "") { start = Math.max(size - Number(m[2]), 0); end = size - 1; } // "bytes=-500" = last 500
  if (start === undefined || start > end || start >= size) {
    headers.set("Content-Range", `bytes */${size}`);
    headers.delete("Content-Length");
    return new Response(null, { status: 416, headers });
  }
  headers.set("Content-Range", `bytes ${start}-${end}/${size}`);
  headers.set("Content-Length", String(end - start + 1));
  return new Response(request.method === "HEAD" ? null : buf.slice(start, end + 1), { status: 206, headers });
}
