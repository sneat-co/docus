// Post-deploy smoke test for the single documentus.app origin. Asserts both
// halves of the routing model render: the static Astro LANDING at reserved
// public paths and the root-mounted Angular APP shell for application deep links.
// A broken deploy (blank page, 404, wrong half served, dead deploy) fails here
// before users see it. See landings/public/_redirects.
//
// Usage: node scripts/post-deploy-smoke.mjs [baseUrl]
//   baseUrl defaults to https://documentus.app

const base = (process.argv[2] || 'https://documentus.app').replace(/\/$/, '');

async function get(path, redirect = 'follow') {
  const res = await fetch(base + path, { redirect });
  const body = res.status < 400 ? await res.text() : '';
  return { url: res.url, status: res.status, body, res };
}

// The Angular app shell carries the <docus-root> host element; the landing does
// not. The landing home mentions "Documentus" but has no <docus-root>.
const isLanding = (b) => /Documentus/i.test(b) && !/<docus-root>/.test(b);
const isAppShell = (b) => /<docus-root>/.test(b);

async function runChecks() {
  const failures = [];
  const check = (cond, msg) => {
    if (!cond) failures.push(msg);
  };

  // --- Landing (reserved public paths) ---
  const home = await get('/');
  check(home.status === 200, `GET / → ${home.status}, want 200`);
  check(isLanding(home.body), 'GET / should render the landing (documentus.app home)');

  // --- Root-mounted app (application deep links) ---
  for (const path of ['/login', '/my']) {
    const r = await get(path);
    check(r.status === 200, `GET ${path} → ${r.status}, want 200 (app shell)`);
    check(isAppShell(r.body), `GET ${path} should serve the <docus-root> app shell`);
  }

  // --- App-side GA must ship in the app JS bundle ---
  // The GA measurement id is a literal in environment.ts, so it is baked into a
  // hashed main-*.js bundle (not the shell HTML). Fetch the shell, then scan the
  // module scripts it references (script[src] + modulepreload) for the id.
  const login = await get('/login');
  let hasGa = /G-D6T636KS8D/.test(login.body);
  if (!hasGa) {
    const jsPaths = new Set();
    const re = /(?:src|href)="(\/?[^"]+?\.js)"/g;
    let m;
    while ((m = re.exec(login.body))) {
      let js = m[1];
      if (!js.startsWith('/')) js = '/' + js;
      jsPaths.add(js);
    }
    for (const js of jsPaths) {
      const r = await get(js);
      if (r.status === 200 && /G-D6T636KS8D/.test(r.body)) {
        hasGa = true;
        break;
      }
    }
  }
  check(hasGa, 'app bundle for /login should carry the GA measurement id G-D6T636KS8D');

  return failures;
}

// Retry: a fresh deploy's assets/version take a few seconds to propagate across
// the edge, so an immediate probe can 404 a just-uploaded asset. Retry the whole
// suite before declaring failure.
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const MAX_ATTEMPTS = 6;
const DELAY_MS = 10_000;

console.log(`Smoke: ${base}`);
let failures = [];
for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
  failures = await runChecks();
  if (!failures.length) break;
  if (attempt < MAX_ATTEMPTS) {
    console.log(
      `Attempt ${attempt}/${MAX_ATTEMPTS} failed (${failures.length}) — ` +
        `retrying in ${DELAY_MS / 1000}s (edge propagation)…`,
    );
    await sleep(DELAY_MS);
  }
}

if (failures.length) {
  console.error(`\nSMOKE FAILED (${failures.length}):`);
  for (const f of failures) console.error(`  ✗ ${f}`);
  process.exit(1);
}
console.log('Smoke OK: landing + root-mounted app both serve correctly (GA present).');
