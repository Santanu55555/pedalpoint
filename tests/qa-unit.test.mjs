import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const ts = require("typescript");
const { NextRequest } = require("next/server");
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

process.env.PP_TEST = "yes";
process.env.DATABASE_URL = "";
process.env.GEMINI_API_KEY = "";
process.env.PP_ADMIN_EMAIL = "admin@pedalpoint.test";
process.env.PP_ADMIN_PASSWORD = "AdminPassword!1234";

// Minimal TS loader with mocked next/headers cookie jar so real lib/* and API
// routes run directly against in-memory PGlite without starting a browser.
const cookieJar = new Map();
const modCache = new Map();

function loadTs(filePath) {
  const full = path.resolve(filePath);
  if (modCache.has(full)) return modCache.get(full).exports;
  const source = readFileSync(full, "utf8");
  const { outputText } = ts.transpileModule(source, {
    fileName: full,
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      jsx: ts.JsxEmit.ReactJSX,
      esModuleInterop: true,
    },
  });
  const mod = { exports: {} };
  modCache.set(full, mod);
  const localRequire = (spec) => {
    if (spec === "next/headers") {
      return {
        cookies: async () => ({
          get: (name) =>
            cookieJar.has(name) ? { name, value: cookieJar.get(name) } : undefined,
        }),
      };
    }
    if (spec === "../Store") return { __esModule: true, default: () => null };
    if (spec.startsWith(".")) {
      const base = path.resolve(path.dirname(full), spec);
      for (const candidate of [base, base + ".ts", base + ".tsx"]) {
        if (existsSync(candidate)) return loadTs(candidate);
      }
    }
    return require(spec);
  };
  new Function("require", "module", "exports", "__filename", "__dirname", outputText)(
    localRequire,
    mod,
    mod.exports,
    full,
    path.dirname(full),
  );
  return mod.exports;
}

const types = loadTs(path.join(root, "lib/types.ts"));
const seed = loadTs(path.join(root, "lib/seed.ts"));
const dbMod = loadTs(path.join(root, "lib/db.ts"));
const advisor = loadTs(path.join(root, "lib/advisor.ts"));
const storeRoute = loadTs(path.join(root, "app/api/store/route.ts"));
const rideSignalsRoute = loadTs(path.join(root, "app/api/ride-signals/route.ts"));
const stratiqRoute = loadTs(path.join(root, "app/api/stratiq/route.ts"));

function req(body, { headers = {}, rawBody, contentType = "application/json" } = {}) {
  const token = cookieJar.get("pedal");
  const allHeaders = {
    host: "127.0.0.1:3319",
    ...(contentType ? { "content-type": contentType } : {}),
    ...(token ? { cookie: `pedal=${token}` } : {}),
    ...headers,
  };
  return new NextRequest("http://127.0.0.1:3319/api/store", {
    method: "POST",
    headers: allHeaders,
    body: rawBody ?? JSON.stringify(body),
  });
}

async function post(body, opts) {
  const res = await storeRoute.POST(req(body, opts));
  const setCookie = res.cookies.get("pedal");
  if (setCookie) {
    if (setCookie.value) cookieJar.set("pedal", setCookie.value);
    else cookieJar.delete("pedal");
  }
  return { res, data: await res.json() };
}

describe("PedalPoint pure domain & seed invariants", () => {
  it("fit() matches contiguous height bands [90, 206) without gaps or overlaps", () => {
    const fits = seed.sizes.map(([low, high, size]) => ({ low, high, size }));
    for (let i = 1; i < fits.length; i++) {
      assert.equal(fits[i].low, fits[i - 1].high, `Gap/overlap at ${fits[i].size}`);
    }
    assert.equal(types.fit(fits, 89.9), undefined);
    assert.equal(types.fit(fits, 90), "K1");
    assert.equal(types.fit(fits, 114.9), "K1");
    assert.equal(types.fit(fits, 115), "K2");
    assert.equal(types.fit(fits, 145), "XS");
    assert.equal(types.fit(fits, 155), "S");
    assert.equal(types.fit(fits, 165), "M");
    assert.equal(types.fit(fits, 175), "L");
    assert.equal(types.fit(fits, 185), "XL");
    assert.equal(types.fit(fits, 205.9), "XL");
    assert.equal(types.fit(fits, 206), undefined);
    assert.equal(types.fit(fits, Number.NaN), undefined);
  });

  it("formats INR money, product summaries, and photo paths consistently", () => {
    assert.equal(types.money(0), "₹0");
    assert.equal(types.money(123456), "₹1,23,456");
    assert.equal(
      types.summary({ category: "Road", gears: 18 }),
      "Road · 18 speed",
    );
    assert.equal(types.summary({ category: "Helmets", gears: 0 }), "Helmets");
    assert.equal(types.photo({ photo: 9651657 }), "/media/9651657.jpg");
  });

  it("seed catalog satisfies schema, media existence, gear, PIN, and size invariants", () => {
    assert.equal(seed.products.length, 35);
    const names = new Set();
    for (const [name, kind, price, gears, photo, desc] of seed.products) {
      assert.equal(names.has(name), false, `Duplicate product ${name}`);
      names.add(name);
      const cat = types.categories[kind];
      assert.ok(cat, `Bad category index ${kind}`);
      assert.ok(price > 0);
      assert.equal(types.bikes.includes(cat), gears > 0, `Gear invariant failed for ${name}`);
      assert.ok(desc.trim().length >= 10);
      assert.equal(
        existsSync(path.join(root, "public/media", `${photo}.jpg`)),
        true,
        `Missing media /media/${photo}.jpg`,
      );
      assert.ok(seed.options(cat, name).length >= 1);
    }
    assert.equal(new Set(seed.pins).size, seed.pins.length);
    for (const pin of seed.pins) assert.match(pin, /^[1-9]\d{5}$/);
    assert.deepEqual(seed.options("Kids", "Pico"), ["K1", "K2"]);
    assert.deepEqual(seed.options("Helmets", "Orbit"), ["S", "M", "L"]);
    assert.deepEqual(seed.options("Accessories", "Grip Gloves"), ["S", "M", "L"]);
    assert.deepEqual(seed.options("Accessories", "Race Jersey"), ["S", "M", "L"]);
    assert.deepEqual(seed.options("Accessories", "Bar Tape"), ["One size"]);
    assert.deepEqual(seed.options("Road", "Apex R1"), ["XS", "S", "M", "L", "XL"]);
  });
});

describe("PedalPoint crypto, PGlite schema, advisor & API routes", () => {
  it("hashes and verifies passwords with timing-safe scrypt and deterministic sha256", async () => {
    assert.equal(dbMod.digest("abc").length, 64);
    assert.equal(dbMod.digest("abc"), dbMod.digest("abc"));
    const h = await dbMod.password("CorrectHorse!1");
    assert.ok(h.includes(":"));
    assert.equal(await dbMod.matches("CorrectHorse!1", h), true);
    assert.equal(await dbMod.matches("WrongPassword!1", h), false);
  });

  it("initializes in-memory PGlite with stock_version column, seed rows, and bootstrap admin", async () => {
    const { q } = await dbMod.db();
    const [{ count: pCount }] = await q("select count(*)::int as count from products");
    assert.equal(pCount, 35);
    const [col] = await q(
      "select attname from pg_attribute where attrelid=to_regclass('variants') and attname='stock_version'",
    );
    assert.equal(col?.attname, "stock_version");
    const [adm] = await q("select admin from users where email=$1", [
      process.env.PP_ADMIN_EMAIL,
    ]);
    assert.equal(adm?.admin, true);

    const compareData = await dbMod.loadData("compare", 0, null);
    assert.ok(compareData.products.length > 0);
    assert.ok(compareData.products.every((p) => p.gears > 0));
  });

  it("recommend() returns in-stock bikes within budget and matching height frame", async () => {
    const { q } = await dbMod.db();
    const ok = await advisor.recommend(q, 170, 40000, "Mountain");
    assert.equal(ok.ai, false);
    assert.ok(ok.matches.length >= 1 && ok.matches.length <= 2);
    for (const m of ok.matches) {
      assert.equal(m.product.category, "Mountain");
      assert.ok(m.product.price <= 40000);
      const frame = m.product.variants.find((v) => v.size === "M");
      assert.ok(frame && frame.stock > 0);
    }
    const empty = await advisor.recommend(q, 170, 100, "Road");
    assert.deepEqual(empty, { matches: [], ai: false });
  });

  it("enforces request hygiene, auth, CSRF, size limit, and 401/403 separation on exports", async () => {
    cookieJar.clear();
    assert.equal((await rideSignalsRoute.GET()).status, 401);
    assert.equal((await stratiqRoute.GET()).status, 401);

    const r415 = await post({ action: "logout" }, { contentType: "text/plain" });
    assert.equal(r415.res.status, 415);

    const rCsrf = await post(
      { action: "logout" },
      { headers: { origin: "https://evil.example" } },
    );
    assert.equal(rCsrf.res.status, 403);

    const rBig = await post(null, { rawBody: JSON.stringify({ pad: "x".repeat(16000) }) });
    assert.equal(rBig.res.status, 400);

    const rBadJson = await post(null, { rawBody: "{broken" });
    assert.equal(rBadJson.res.status, 400);

    const rUnauthCart = await post({ action: "cart", variant: 1, delta: 1 });
    assert.equal(rUnauthCart.res.status, 401);

    const rRec = await post({ action: "recommend", cm: 170, budget: 35000, use: "Hybrid" });
    assert.equal(rRec.res.status, 200);
    assert.ok(Array.isArray(rRec.data.matches));

    const rRecBad = await post({ action: "recommend", cm: 50, budget: 35000, use: "Hybrid" });
    assert.equal(rRecBad.res.status, 400);
  });

  it("handles signup/login/logout, saved, cart, mixed checkout, stock_version, and verified reviews", async () => {
    cookieJar.clear();
    const signup = await post({
      action: "signup",
      name: "Test Buyer",
      email: "buyer1@pedalpoint.test",
      password: "Password!123",
    });
    assert.equal(signup.res.status, 200);
    assert.ok(cookieJar.get("pedal"));

    // Non-admin gets 403 (not 401) on admin exports and admin actions.
    assert.equal((await rideSignalsRoute.GET()).status, 403);
    assert.equal((await stratiqRoute.GET()).status, 403);
    assert.equal((await post({ action: "pin", pin: "411002" })).res.status, 403);

    // Duplicate signup => 409
    const dup = await post({
      action: "signup",
      name: "Dup",
      email: "buyer1@pedalpoint.test",
      password: "Password!123",
    });
    assert.equal(dup.res.status, 409);

    // Save / unsave
    assert.equal((await post({ action: "save", id: 1, saved: true })).res.status, 200);
    const { q } = await dbMod.db();
    const [bike] = await q(
      "select v.id, v.stock, v.stock_version, p.id as pid, p.price from variants v join products p on p.id=v.product where p.gears>0 and v.stock>=2 order by v.id limit 1",
    );
    const [helmet] = await q(
      "select v.id, v.stock, p.price from variants v join products p on p.id=v.product where p.gears=0 and v.stock>=2 order by v.id limit 1",
    );

    // Review before purchase => 403
    assert.equal(
      (await post({ action: "review", id: bike.pid, rating: 5, body: "Great bike!" })).res.status,
      403,
    );

    // Helmet-only cart allows unlisted PIN but rejects service assembly
    assert.equal((await post({ action: "cart", variant: helmet.id, delta: 1 })).res.status, 200);
    const badService = await post({
      action: "checkout",
      pin: "999999",
      address: "12 MG Road, Pune",
      service: true,
      expected: helmet.price + 399,
    });
    assert.equal(badService.res.status, 400);

    // Add bike -> reject unlisted PIN, reject tampered expected total
    assert.equal((await post({ action: "cart", variant: bike.id, delta: 1 })).res.status, 200);
    assert.equal(
      (await post({ action: "cart", variant: bike.id, delta: 10 })).res.status,
      400,
    );
    const badPin = await post({
      action: "checkout",
      pin: "999999",
      address: "12 MG Road, Pune",
      service: true,
      expected: bike.price + helmet.price + 399,
    });
    assert.equal(badPin.res.status, 400);

    const badTotal = await post({
      action: "checkout",
      pin: "411001",
      address: "12 MG Road, Pune",
      service: true,
      expected: 1,
    });
    assert.equal(badTotal.res.status, 409);

    // Valid mixed checkout with assembly (+399 applied once to bike sale)
    const okOrder = await post({
      action: "checkout",
      pin: "411001",
      address: "12 MG Road, Pune",
      service: true,
      expected: bike.price + helmet.price + 399,
    });
    assert.equal(okOrder.res.status, 200);
    assert.ok(okOrder.data.order > 0);

    const [afterBike] = await q(
      "select stock, stock_version from variants where id=$1",
      [bike.id],
    );
    assert.equal(afterBike.stock, bike.stock - 1);
    assert.equal(afterBike.stock_version, bike.stock_version + 1);

    const sales = await q("select revenue from sales where orderid=$1 order by revenue desc", [
      okOrder.data.order,
    ]);
    assert.equal(
      sales.reduce((s, r) => s + r.revenue, 0),
      bike.price + helmet.price + 399,
    );

    // Verified buyer review succeeds once, duplicate rejected
    assert.equal(
      (await post({ action: "review", id: bike.pid, rating: 5, body: "Solid ride on hills" }))
        .res.status,
      200,
    );
    assert.equal(
      (await post({ action: "review", id: bike.pid, rating: 4, body: "Second review blocked" }))
        .res.status,
      403,
    );

    // Logout clears cookie
    assert.equal((await post({ action: "logout" })).res.status, 200);
    assert.equal(cookieJar.get("pedal"), undefined);
  });

  it("supports admin exports, PIN CRUD, product creation, and optimistic stock_version conflicts", async () => {
    cookieJar.clear();
    const badLogin = await post({
      action: "login",
      email: process.env.PP_ADMIN_EMAIL,
      password: "WrongPassword!12",
    });
    assert.equal(badLogin.res.status, 401);

    const adminLogin = await post({
      action: "login",
      email: process.env.PP_ADMIN_EMAIL,
      password: process.env.PP_ADMIN_PASSWORD,
    });
    assert.equal(adminLogin.res.status, 200);

    const rs = await rideSignalsRoute.GET();
    assert.equal(rs.status, 200);
    assert.equal(rs.headers.get("cache-control"), "no-store");
    const snap = await rs.json();
    assert.equal(snap.format, "pedalpoint.v1");
    assert.ok(snap.variants.length > 0);

    const csvRes = await stratiqRoute.GET();
    assert.equal(csvRes.status, 200);
    assert.match(csvRes.headers.get("content-type"), /text\/csv/);
    const csvText = await csvRes.text();
    assert.ok(csvText.startsWith("Date,Source,Leads,Conversion Rate,Revenue\r\n"));

    assert.equal((await post({ action: "pin", pin: "411002" })).res.status, 200);
    assert.equal((await post({ action: "pin", pin: "411002", remove: true })).res.status, 200);

    // Invalid gears rejected
    assert.equal(
      (
        await post({
          action: "product",
          name: "Bad Helmet",
          category: "Helmets",
          price: 1500,
          gears: 7,
          photo: 11885682,
          description: "Should fail because helmets cannot have gears",
          variants: [{ size: "M", stock: 3 }],
        })
      ).res.status,
      400,
    );

    // Valid new product
    const created = await post({
      action: "product",
      name: "QA Cruiser",
      category: "Hybrid",
      price: 19990,
      gears: 8,
      photo: 12280592,
      description: "Test hybrid bicycle created in PGlite QA suite",
      variants: [
        { size: "M", stock: 4 },
        { size: "L", stock: 2 },
      ],
    });
    assert.equal(created.res.status, 200);

    const { q } = await dbMod.db();
    const [p] = await q("select id from products where name='QA Cruiser'");
    const [vm] = await q("select stock, stock_version from variants where product=$1 and size='M'", [
      p.id,
    ]);

    // Unversioned stock change rejected with 409
    assert.equal(
      (
        await post({
          action: "product",
          id: p.id,
          name: "QA Cruiser",
          category: "Hybrid",
          price: 19990,
          gears: 8,
          photo: 12280592,
          description: "Test hybrid bicycle created in PGlite QA suite",
          variants: [{ size: "M", stock: 9 }],
        })
      ).res.status,
      409,
    );

    // Versioned update succeeds once; stale replay returns 409
    const editOk = await post({
      action: "product",
      id: p.id,
      name: "QA Cruiser",
      category: "Hybrid",
      price: 19990,
      gears: 8,
      photo: 12280592,
      description: "Test hybrid bicycle created in PGlite QA suite",
      stockChanges: [{ size: "M", stock: 7, version: vm.stock_version }],
    });
    assert.equal(editOk.res.status, 200);

    const editStale = await post({
      action: "product",
      id: p.id,
      name: "QA Cruiser",
      category: "Hybrid",
      price: 19990,
      gears: 8,
      photo: 12280592,
      description: "Test hybrid bicycle created in PGlite QA suite",
      stockChanges: [{ size: "M", stock: 1, version: vm.stock_version }],
    });
    assert.equal(editStale.res.status, 409);
  });

  it("rate limits repeated auth attempts with 429", async () => {
    cookieJar.clear();
    let lastStatus = 0;
    for (let i = 0; i < 16; i++) {
      const r = await post({
        action: "login",
        email: "ratelimit@pedalpoint.test",
        password: "WrongPassword!12",
      });
      lastStatus = r.res.status;
    }
    assert.equal(lastStatus, 429);
  });
});

describe("PedalPoint security headers, region config, and SEO files", () => {
  it("configures CSP, Permissions-Policy, sin1 region, robots, sitemap, and boundaries", async () => {
    const nextCfg = (await import("../next.config.mjs")).default;
    const rules = await nextCfg.headers();
    const map = Object.fromEntries(rules[0].headers.map((h) => [h.key, h.value]));
    assert.match(map["Content-Security-Policy"], /frame-ancestors 'none'/);
    assert.match(map["Permissions-Policy"], /geolocation=\(self\)/);
    assert.equal(map["X-Frame-Options"], "DENY");
    assert.equal(map["X-Content-Type-Options"], "nosniff");
    assert.equal(map["Referrer-Policy"], "strict-origin-when-cross-origin");

    const vercel = JSON.parse(readFileSync(path.join(root, "vercel.json"), "utf8"));
    assert.deepEqual(vercel.regions, ["sin1"]);

    for (const rel of ["app/robots.ts", "app/sitemap.ts", "app/not-found.tsx", "app/error.tsx"]) {
      assert.equal(existsSync(path.join(root, rel)), true, `Missing ${rel}`);
    }
    const layout = readFileSync(path.join(root, "app/layout.tsx"), "utf8");
    assert.match(layout, /metadataBase/);
    assert.equal(layout.includes('canonical: "/"'), false, "Root layout must not pin canonical to /");
    assert.equal(layout.includes('url: "https://pedalpoint.webyor.com/"'), false, "Root layout must not pin openGraph.url to /");

    const pageMod = loadTs(path.join(root, "app/[[...path]]/page.tsx"));
    const homeMeta = await pageMod.generateMetadata({ params: Promise.resolve({}) });
    assert.equal(homeMeta.alternates.canonical, "/");
    assert.equal(homeMeta.openGraph.url, "https://pedalpoint.webyor.com/");

    const shopMeta = await pageMod.generateMetadata({ params: Promise.resolve({ path: ["shop"] }) });
    assert.equal(shopMeta.alternates.canonical, "/shop");
    assert.equal(shopMeta.openGraph.url, "https://pedalpoint.webyor.com/shop");

    const finderMeta = await pageMod.generateMetadata({ params: Promise.resolve({ path: ["finder"] }) });
    assert.equal(finderMeta.alternates.canonical, "/finder");
    assert.equal(finderMeta.openGraph.url, "https://pedalpoint.webyor.com/finder");

    const compareMeta = await pageMod.generateMetadata({ params: Promise.resolve({ path: ["compare"] }) });
    assert.equal(compareMeta.alternates.canonical, "/compare");

    const productMeta = await pageMod.generateMetadata({
      params: Promise.resolve({ path: ["product", "1"] }),
    });
    assert.equal(productMeta.alternates.canonical, "/product/1");
    assert.equal(productMeta.openGraph.url, "https://pedalpoint.webyor.com/product/1");
    assert.match(productMeta.title, /Apex R1/);

    const cartMeta = await pageMod.generateMetadata({ params: Promise.resolve({ path: ["cart"] }) });
    assert.equal(cartMeta.robots.index, false);
  });
});
