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
    return env.ASSETS.fetch(request);
  },
};
