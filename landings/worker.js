// Edge router for the single product origin.
//
//   reserved public path -> landing (static asset, or its own 404)
//   everything else       -> root-mounted app shell (index.app.html)
//
// The landing owns `/` (index.html); the app is mounted at the root and its SPA
// shell is stored as index.app.html so the two never collide. See backstage
// ADR 0001 and sneat-libs docs/extension-standards/routing-and-deployment.md.
//
// TODAY index.app.html is a minimal static "app coming soon" shell. When the
// real docus Angular SPA is wired into this origin it replaces that file at the
// same path — this router does not change.
//
// Canonical reserved-path contract: @sneat/core reserved-public-path.ts. Inlined
// here to keep this Worker dependency-free — KEEP IN SYNC with that source.

// Locale codes whose /{locale}/* subtree is landing content. Explicit list, NOT
// "any two-letter segment": /my (the personal dashboard) is also two letters and
// must stay an application route. Add locales as the landing publishes them.
const RESERVED_LOCALES = ['en'];

// Firebase Auth serves its sign-in handler + helpers under /__/ (e.g.
// /__/auth/handler, /__/auth/iframe, /__/firebase/init.json). The app keeps
// authDomain = the current origin (documentus.app) for same-origin redirect
// sign-in, but documentus.app is served by this Worker, not Firebase Hosting
// — so reverse-proxy /__/ to the project's Firebase Hosting origin, which serves
// the real handler. Rewrite (not a 3xx) per site-hosting-pattern
// REQ:redirect-signin-optional.
const FIREBASE_HOSTING_HOST = 'sneat-eur3-1.firebaseapp.com';

function isReservedPublicPath(pathname) {
  let p = pathname || '/';
  if (p.length > 1 && p.endsWith('/')) p = p.replace(/\/+$/, '') || '/';
  if (p === '/') return true;
  if (RESERVED_LOCALES.includes(p.split('/')[1])) return true;
  if (p === '/static' || p.startsWith('/static/')) return true;
  if (p === '/.well-known' || p.startsWith('/.well-known/')) return true;
  if (p === '/robots.txt') return true;
  if (/^\/sitemap[-\w]*\.xml$/.test(p)) return true;
  if (p === '/favicon.ico' || p === '/favicon.svg') return true;
  if (p === '/manifest.webmanifest') return true;
  return false;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const p = url.pathname;

    // www -> apex (documentus.app is the single canonical host). 301 preserves
    // path + query. Attached via a `www.*` zone route (not a 2nd custom domain,
    // so no duplicate content is served). The zone Redirect Rule alternative
    // needs a Zone:DNS:Edit / Rulesets token this deploy token lacks.
    if (url.hostname.startsWith('www.')) {
      url.hostname = url.hostname.slice(4);
      return Response.redirect(url.toString(), 301);
    }

    // Firebase Auth handler + helpers (/__/*) -> reverse-proxy to Firebase
    // Hosting, which serves them. Keeps redirect sign-in same-origin on
    // documentus.app (a rewrite, never a 3xx).
    if (p === '/__' || p.startsWith('/__/')) {
      const upstream = new URL(url);
      upstream.protocol = 'https:';
      upstream.hostname = FIREBASE_HOSTING_HOST;
      upstream.port = '';
      const headers = new Headers(request.headers);
      headers.delete('host'); // let fetch set Host from the upstream URL
      return fetch(upstream.toString(), {
        method: request.method,
        headers,
        body:
          request.method === 'GET' || request.method === 'HEAD'
            ? undefined
            : request.body,
        redirect: 'manual',
      });
    }

    // Legacy /pwa/* backward compatibility -> root-mounted route (permanent).
    // Remove once no old /pwa/* links remain.
    if (p === '/pwa' || p.startsWith('/pwa/')) {
      url.pathname = p.slice('/pwa'.length) || '/';
      return Response.redirect(url.toString(), 301);
    }

    // Serve a matching static asset: landing pages + the app's JS/CSS/assets.
    const res = await env.ASSETS.fetch(request);
    if (res.status !== 404) return res;

    // Asset miss. Reserved public space never falls back to the app shell — a
    // missing landing page or static file 404s as itself.
    if (isReservedPublicPath(p)) return res;

    // Application deep link (e.g. /space/..., /my, /login) -> serve the app
    // SPA shell as 200 at the REQUESTED url, following any html_handling redirect
    // (Cloudflare Assets rewrites `/index.app.html` -> `/index.app`) so the deep
    // link keeps its URL instead of bouncing the browser to the shell path.
    const shellUrl = new URL('/index.app.html', url.origin);
    let shell = await env.ASSETS.fetch(new Request(shellUrl, request));
    if (shell.status >= 301 && shell.status <= 308) {
      const loc = shell.headers.get('location');
      if (loc) {
        shell = await env.ASSETS.fetch(
          new Request(new URL(loc, url.origin), request),
        );
      }
    }
    return new Response(shell.body, { status: 200, headers: shell.headers });
  },
};
