"use client";
import Link from "next/link";
import {
  useState,
  useRef,
  useEffect,
  useTransition,
  createContext,
  useContext,
  FormEvent,
} from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowUpRight,
  ArrowRight,
  ArrowLeft,
  Search,
  Heart,
  ShoppingBag,
  UserRound,
  Menu,
  X,
  Plus,
  Minus,
  Trash2,
  Check,
  GitCompareArrows,
  MapPin,
  LocateFixed,
  Sparkles,
  ChevronDown,
  Ruler,
} from "lucide-react";
import {
  Data,
  Product,
  bikes,
  categories,
  fit,
  money,
  summary,
  photo,
} from "../lib/types";
import { options, photos } from "../lib/seed";
import BikeStudio from "./BikeStudio";
import { Hero, Gallery } from "./Gallery";

type Result = {
  order?: number;
  matches?: { id: number; reason: string }[];
  ai?: boolean;
};
type Context = {
  d: Data;
  busy: boolean;
  run: (
    action: string,
    body?: object,
    after?: (r: Result) => void,
    refresh?: boolean,
  ) => Promise<void>;
  auth: (destination?: string) => boolean;
  compare: number[];
  toggle: (id: number) => void;
  notify: (s: string) => void;
};
const ShopContext = createContext<Context>(null!);
const useShop = () => useContext(ShopContext);
function fields(e: FormEvent<HTMLFormElement>) {
  e.preventDefault();
  return Object.fromEntries(new FormData(e.currentTarget)) as Record<
    string,
    string
  >;
}
function Logo() {
  return (
    <Link className="logo" href="/">
      <svg
        width="43"
        height="34"
        viewBox="0 0 43 34"
        fill="currentColor"
        aria-hidden
      >
        <path d="M0 31 14 3h7L7 31zm11 0L25 3h10c10 0 9 16-2 19h-8l4-8h3c3 0 4-4 1-4h-4L19 31z" />
      </svg>
      PedalPoint
    </Link>
  );
}
function Header({ home }: { home: boolean }) {
  const { d, compare } = useShop();
  const [open, setOpen] = useState(false);
  const [pastHero, setPastHero] = useState(false);
  useEffect(() => {
    if (!home) return;
    const update = () => setPastHero(window.scrollY > 50);
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, [home]);
  const menu = useRef<HTMLButtonElement>(null);
  const count = d.cart.reduce((s, c) => s + c.qty, 0);
  return (
    <header
      className={home ? (pastHero || open ? "floating" : "overFilm") : ""}
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          setOpen(false);
          menu.current?.focus();
        }
      }}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false);
      }}
    >
      <div className="wrap between">
        <button
          aria-label="Menu"
          ref={menu}
          aria-expanded={open}
          aria-controls="shop-navigation"
          className="mobile"
          onClick={() => setOpen(!open)}
        >
          {open ? <X /> : <Menu />}
        </button>
        <Logo />
        <nav
          id="shop-navigation"
          className={open ? "open" : ""}
          onClick={() => setOpen(false)}
        >
          <div className="drop">
            <Link href="/shop">
              Bikes <ChevronDown size={15} />
            </Link>
            <div>
              {home && (
                <a className="jumpTerrain" href="#films">
                  Shop by terrain
                </a>
              )}
              {bikes.map((b) => (
                <Link key={b} href={"/shop?type=" + b}>
                  {b}
                </Link>
              ))}
            </div>
          </div>
          <Link href="/shop?type=Gear">Gear</Link>
          {home && <a href="#studio">3D studio</a>}
          {home && (
            <a className="mobile" href="#films">
              Shop by terrain
            </a>
          )}
          <Link href="/compare">
            Compare{compare.length ? " (" + compare.length + ")" : ""}
          </Link>
          <Link href="/finder">
            <Sparkles size={17} /> Bike finder
          </Link>
          {d.user?.admin && <Link href="/admin">Admin</Link>}
          <Link className="mobile" href="/saved">
            Wishlist
          </Link>
          <Link className="mobile" href={d.user ? "/account" : "/login"}>
            Account
          </Link>
        </nav>
        <div className="tools">
          <Link
            href="/shop?search=1"
            aria-label="Search"
            onClick={() => {
              setOpen(false);
              document
                .querySelector<HTMLInputElement>(
                  'input[aria-label="Search products"]',
                )
                ?.focus();
            }}
          >
            <Search />
          </Link>
          <Link href="/saved" className="desktop" aria-label="Wishlist">
            <Heart />
            {d.saved.length > 0 && <sup>{d.saved.length}</sup>}
          </Link>
          <Link
            className="desktop"
            href={d.user ? "/account" : "/login"}
            aria-label="Account"
          >
            <UserRound />
          </Link>
          <Link href="/cart" aria-label={"Cart (" + count + ")"}>
            <ShoppingBag />
            <sup>{count}</sup>
          </Link>
        </div>
      </div>
    </header>
  );
}
export default function Store({
  data: d,
  view,
  id,
}: {
  data: Data;
  view: string;
  id: number;
}) {
  const routeParams = useSearchParams();
  const router = useRouter(),
    [loading, setLoading] = useState(false),
    [pending, transition] = useTransition();
  const [problem, report] = useState("");
  const [msg, notify] = useState(""),
    [compare, setCompare] = useState<number[]>([]);
  useEffect(() => {
    try {
      setCompare(JSON.parse(localStorage.getItem("compare") || "[]"));
    } catch {}
  }, []);
  useEffect(() => {
    if (msg) {
      const t = setTimeout(() => notify(""), 4300);
      return () => clearTimeout(t);
    }
  }, [msg]);
  const auth = (destination?: string) => {
    if (d.user) return true;
    router.push(
      "/login?next=" +
        encodeURIComponent(destination || location.pathname + location.search),
    );
    return false;
  };
  async function run(
    action: string,
    body: object = {},
    after?: (r: Result) => void,
    refresh = true,
  ) {
    if (loading) return;
    setLoading(true);
    report("");
    notify("");
    try {
      const res = await fetch("/api/store", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, ...body }),
      });
      const result = await res.json();
      if (!res.ok) return report(result.error || "Please try again.");
      after?.(result);
      if (refresh) transition(() => router.refresh());
    } catch {
      report(
        action === "checkout"
          ? "Connection interrupted. Check your orders before retrying."
          : "Connection interrupted. Please try again.",
      );
    } finally {
      setLoading(false);
    }
  }
  function toggle(n: number) {
    const next = compare.includes(n)
      ? compare.filter((i) => i !== n)
      : [...compare, n];
    if (next.length > 3)
      return notify("Compare up to three bikes. Remove one first.");
    try {
      localStorage.setItem("compare", JSON.stringify(next));
    } catch {
      notify("Comparison is available on this page only.");
    }
    setCompare(next);
  }
  return (
    <ShopContext.Provider
      value={{
        d,
        run,
        busy: loading || pending,
        auth,
        compare,
        toggle,
        notify,
      }}
    >
      <a href="#content" className="skipShop">
        Skip to content
      </a>
      <Header home={view === "home"} />
      <main id="content" aria-busy={loading || pending}>
        {view === "home" ? (
          <Home />
        ) : (
          <div className="wrap page">
            {view === "shop" ? (
              <Shop />
            ) : view === "product" ? (
              <Detail
                key={routeParams.toString()}
                p={d.products.find((p) => p.id === id)!}
              />
            ) : view === "finder" ? (
              <Finder />
            ) : view === "compare" ? (
              <Compare />
            ) : view === "saved" ? (
              <>
                <h1>Wishlist</h1>
                <Cards
                  list={d.products.filter((p) => d.saved.includes(p.id))}
                />
              </>
            ) : view === "login" || view === "signup" ? (
              <Login signup={view === "signup"} />
            ) : view === "cart" || view === "checkout" ? (
              <Cart checkout={view === "checkout"} />
            ) : view === "orders" ? (
              <Orders id={id} />
            ) : view === "admin" ? (
              <Admin />
            ) : (
              <Account />
            )}
          </div>
        )}
      </main>
      <footer>
        <div className="wrap between">
          <Logo />
          <Link href="/shop">Bikes</Link>
          <Link href="/finder">Bike finder</Link>
          <Link href="/orders">Orders</Link>
          <small>Demo store · Simulated payments</small>
        </div>
      </footer>
      {(problem || msg) && (
        <div className="toast">
          <span role={problem ? "alert" : "status"}>{problem || msg}</span>
          <button
            aria-label="Dismiss message"
            onClick={() => {
              report("");
              notify("");
            }}
          >
            <X size={19} />
          </button>
        </div>
      )}
    </ShopContext.Provider>
  );
}
function Home() {
  const { d } = useShop();
  return (
    <>
      <Hero />
      <BikeStudio />
      <div className="benefits wrap">
        <Link href="/finder">
          <Ruler />
          Find your frame
        </Link>
        <Link href="/compare">
          <GitCompareArrows />
          Compare bikes
        </Link>
        <a href="#picks">
          <ShoppingBag />
          Staff picks
        </a>
      </div>
      <Gallery products={d.products} />
      <section id="picks" className="block wrap">
        <div className="between sectionTitle">
          <h2>Staff picks</h2>
          <Link className="under" href="/shop">
            All bikes <ArrowRight />
          </Link>
        </div>
        <Cards list={d.products.slice(0, 4)} />
      </section>
    </>
  );
}
function Save({ p }: { p: Product }) {
  const { d, run, busy, auth, notify } = useShop(),
    saved = d.saved.includes(p.id);
  return (
    <button
      className="save circle"
      aria-pressed={saved}
      aria-label={(saved ? "Unsave " : "Save ") + p.name}
      disabled={busy}
      onClick={() =>
        auth() &&
        run("save", { id: p.id, saved: !saved }, () =>
          notify(
            p.name + (saved ? " removed from wishlist" : " saved to wishlist"),
          ),
        )
      }
    >
      <Heart fill={saved ? "currentColor" : "none"} />
    </button>
  );
}
function CompareButton({ p }: { p: Product }) {
  const { toggle, compare } = useShop();
  return (
    <button
      aria-pressed={compare.includes(p.id)}
      className="smallLink"
      onClick={() => toggle(p.id)}
    >
      {compare.includes(p.id) ? (
        <>
          <Check /> Comparing
        </>
      ) : (
        <>
          <GitCompareArrows /> Compare
        </>
      )}
    </button>
  );
}
function Card({ p, frame }: { p: Product; frame?: string }) {
  const url =
    "/product/" + p.id + (frame ? "?frame=" + encodeURIComponent(frame) : "");
  return (
    <article className="card">
      <div className="picture">
        <Link href={url}>
          <img src={photo(p)} loading="lazy" alt={p.name} />
        </Link>
        <Save p={p} />
        {!p.variants.some((v) => v.stock) && <span>Sold out</span>}
      </div>
      <div className="between">
        <small>{summary(p)}</small>
        {p.count > 0 && (
          <span>
            ★ {p.rating} ({p.count})
          </span>
        )}
      </div>
      <Link href={url}>
        <h4>{p.name}</h4>
      </Link>
      <div className="between">
        <b>{money(p.price)}</b>
        {!!p.gears && <CompareButton p={p} />}
      </div>
    </article>
  );
}
function Cards({ list }: { list: Product[] }) {
  return list.length ? (
    <div className="grid">
      {list.map((p) => (
        <Card key={p.id} p={p} />
      ))}
    </div>
  ) : (
    <Empty text="No items here yet." />
  );
}
function Empty({ text }: { text: string }) {
  return (
    <div className="panel stack">
      <p>{text}</p>
      <Link className="btn" href="/shop?type=All">
        Explore the store <ArrowRight />
      </Link>
    </div>
  );
}
function Shop() {
  const { d, compare } = useShop(),
    params = useSearchParams();
  const type = params.get("type") || (params.has("search") ? "All" : "Bikes");
  const router = useRouter();
  function resetFilters() {
    query("");
    stock(false);
    order("Featured");
    router.replace("/shop?type=All", { scroll: false });
  }
  const [q, query] = useState(""),
    [sort, order] = useState("Featured"),
    [available, stock] = useState(false);
  const filters = useRef<HTMLDivElement>(null);
  const search = useRef<HTMLInputElement>(null);
  const searching = params.has("search");
  useEffect(() => {
    const group = filters.current;
    const active = group?.querySelector<HTMLElement>('[aria-current="page"]');
    if (group && active)
      group.scrollLeft =
        active.getBoundingClientRect().left -
        group.getBoundingClientRect().left +
        group.scrollLeft -
        (group.clientWidth - active.offsetWidth) / 2;
    if (searching) search.current?.focus();
  }, [type, searching]);
  const list = d.products.filter(
    (p) =>
      (type === "All" ||
        type === p.category ||
        type === (p.gears ? "Bikes" : "Gear")) &&
      [p.name, p.category, p.description]
        .join(" ")
        .toLowerCase()
        .includes(q.trim().toLowerCase()) &&
      (!available || p.variants.some((v) => v.stock)),
  );
  const cover: Record<string, string> = {
    Mountain: "mountain",
    Hybrid: "explore",
    Road: "road",
    Kids: "33497179",
    Gear: "11885682",
    Helmets: "11885682",
    Accessories: "12266473",
  };
  if (sort !== "Featured")
    list.sort(
      (a, b) => (a.price - b.price) * (sort === "Price: low first" ? 1 : -1),
    );
  return (
    <>
      <div className="collectionBanner">
        <img
          alt=""
          src={
            "/media/" +
            (Object.hasOwn(cover, type) ? cover[type] : "ride") +
            ".jpg"
          }
        />
        <h1>{type === "All" ? "Shop all" : type}</h1>
      </div>
      <div className="filters row" ref={filters}>
        {["All", "Bikes", ...bikes, "Gear", "Helmets", "Accessories"].map(
          (t) => (
            <Link
              key={t}
              aria-current={t === type ? "page" : undefined}
              className={"pill " + (t === type ? "selected" : "")}
              href={"/shop?type=" + t}
            >
              {t}
            </Link>
          ),
        )}
      </div>
      <div className="row toolbar">
        <label className="search">
          <Search />
          <input
            aria-label="Search products"
            placeholder="Search bikes and gear"
            ref={search}
            value={q}
            onChange={(e) => query(e.target.value)}
          />
        </label>
        <span aria-live="polite">
          {list.length} {list.length === 1 ? "product" : "products"}
        </span>
        {(q || available || sort !== "Featured") && (
          <button className="clearFilters" onClick={resetFilters}>
            Clear filters
          </button>
        )}
        <label className="check">
          <input
            type="checkbox"
            checked={available}
            onChange={(e) => stock(e.target.checked)}
          />{" "}
          In stock
        </label>
        <select
          aria-label="Sort"
          value={sort}
          onChange={(e) => order(e.target.value)}
        >
          {["Featured", "Price: low first", "Price: high first"].map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
      </div>
      {list.length ? (
        <Cards list={list} />
      ) : (
        <div className="panel stack">
          <h3>No matches</h3>
          <p>Try a shorter search or browse the full catalog.</p>
          <button className="btn" onClick={resetFilters}>
            Show all products
          </button>
        </div>
      )}
      {!!compare.length && (
        <Link className="btn float lime" href="/compare">
          Compare ({compare.length}) <ArrowRight />
        </Link>
      )}
    </>
  );
}
function Compare() {
  const { compare, d, toggle } = useShop();
  const list = d.products.filter((p) => p.gears && compare.includes(p.id));
  return (
    <>
      <h1>Compare bikes</h1>
      <p>Choose up to three bikes from the shop.</p>
      <div className="grid compare">
        {list.map((p) => (
          <div key={p.id}>
            <Card p={p} />
            <p>{p.description}</p>
            <dl>
              <dt>Gears</dt>
              <dd>{p.gears}</dd>
              <dt>In stock</dt>
              <dd>
                {p.variants
                  .filter((v) => v.stock)
                  .map((v) => v.size)
                  .join(", ") || "Sold out"}
              </dd>
            </dl>
            <button className="under" onClick={() => toggle(p.id)}>
              Remove
            </button>
          </div>
        ))}
        {list.length < 3 && (
          <Link className="panel add" href="/shop">
            <Plus /> Add bike
          </Link>
        )}
      </div>
    </>
  );
}
function Finder() {
  const { d, run, busy } = useShop();
  const [cm, height] = useState("170"),
    [result, set] = useState<Result>();
  const matches = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (result && matches.current) {
      matches.current.focus({ preventScroll: true });
      if (
        matches.current.getBoundingClientRect().top >
          window.innerHeight - 320 ||
        matches.current.getBoundingClientRect().top < 80
      )
        matches.current.scrollIntoView({ block: "start" });
    }
  }, [result]);
  const size = fit(d.fits, +cm);
  return (
    <>
      <div className="kicker">
        <i /> Personal sizing
      </div>
      <h1>Bike finder</h1>
      <div className="split">
        <form
          className="panel stack"
          onChange={() => set(undefined)}
          onSubmit={(e) => {
            const f = fields(e);
            run(
              "recommend",
              { cm: +cm, budget: +f.budget, use: f.use },
              set,
              false,
            );
          }}
        >
          <p>
            Tell us how you ride. We’ll match your frame and budget to bikes in
            stock.
          </p>
          <label>
            Height (cm)
            <input
              type="number"
              min="90"
              max="205"
              required
              value={cm}
              onChange={(e) => height(e.target.value)}
            />
          </label>
          <input
            type="range"
            aria-label="Adjust height in centimetres"
            className="heightRange"
            min="90"
            max="205"
            value={cm || 90}
            onChange={(e) => height(e.target.value)}
          />
          <div className="notice" role="status">
            Suggested frame <strong>{size || "Enter 90–205 cm"}</strong>
          </div>
          <label>
            Main use
            <select name="use">
              {[
                "Road rides",
                "Mountain trails",
                "City commuting",
                "Kids rides",
              ].map((t, i) => (
                <option key={t} value={bikes[i]}>
                  {t}
                </option>
              ))}
            </select>
          </label>
          <label>
            Budget (₹)
            <input
              name="budget"
              type="number"
              min="1"
              max="1000000"
              required
              defaultValue="30000"
            />
          </label>
          <button className="btn lime" disabled={busy}>
            <Sparkles /> {busy ? "Matching…" : "Find my bikes"}
          </button>
        </form>
        <div>
          {result ? (
            <>
              <h3 ref={matches} tabIndex={-1} className="matchTitle">
                {result.ai ? "AI picks" : "Catalog matches"} (
                {result.matches?.length ?? 0})
              </h3>
              {result.matches?.length ? (
                <div className="grid two">
                  {result.matches.map((m) => (
                    <div key={m.id}>
                      <Card
                        frame={size}
                        p={d.products.find((p) => p.id === m.id)!}
                      />
                      <p>{m.reason}</p>
                    </div>
                  ))}
                </div>
              ) : (
                <p>
                  No in-stock matches. Try a different budget or riding style.
                  Kids frames cover 90–144 cm.
                </p>
              )}
            </>
          ) : (
            <>
              <div className="fitImage">
                <img src="/media/road.jpg" alt="" />
                <div>
                  <small>Your frame</small>
                  <b>{size || "—"}</b>
                </div>
              </div>
              <h3>Frame guide</h3>
              <p>Use the chart as a starting point. Fit varies by model.</p>
              {d.fits.map((f) => (
                <div
                  className={
                    "line between " + (size === f.size ? "highlight" : "")
                  }
                  key={f.size}
                >
                  {f.low}–{f.high - 1} cm <b>{f.size}</b>
                </div>
              ))}
            </>
          )}
        </div>
      </div>
    </>
  );
}
function Detail({ p }: { p: Product }) {
  const { d, auth, run, busy } = useShop();
  const params = useSearchParams();
  const requested = p.gears ? params.get("frame") : null;
  const [chosen, select] = useState<number | null>(() => {
    const initial =
      requested !== null
        ? p.variants.find((v) => v.size === requested)
        : params.has("variant")
          ? p.variants.find((v) => v.id === Number(params.get("variant")))
          : p.variants.find((v) => v.stock);
    return initial?.stock ? initial.id : null;
  });
  const variant = p.variants.find((v) => v.id === chosen && v.stock > 0);
  const [cm, height] = useState(""),
    [pin, code] = useState("");
  const size = cm ? fit(d.fits, +cm) : requested;
  const suggestion = p.variants.find((v) => v.size === size);
  const hasStock = p.variants.some((v) => v.stock > 0);
  // After an explicit alternative choice, preserve that choice across login.
  const returnPath =
    "/product/" +
    p.id +
    "?variant=" +
    variant?.id +
    (size && size === variant?.size
      ? "&frame=" + encodeURIComponent(size)
      : "");
  return (
    <>
      <Link className="under back" href={"/shop?type=" + p.category}>
        <ArrowLeft /> All {p.category.toLowerCase()}
      </Link>
      <div className="split detail">
        <div className="picture">
          <img src={photo(p)} alt={p.name} />
          <Save p={p} />
        </div>
        <div className="stack">
          <div className="between">
            <small>{summary(p)}</small>
            {!!p.gears && <CompareButton p={p} />}
          </div>
          <h1>{p.name}</h1>
          <h4>{money(p.price)}</h4>
          <p>{p.description}</p>
          {!!p.gears && (
            <div className="panel stack">
              <label>
                <Ruler size={18} /> Find your frame
                <input
                  placeholder="Height in cm"
                  aria-label="Height in cm"
                  type="number"
                  min="90"
                  max="205"
                  value={cm}
                  onChange={(e) => {
                    height(e.target.value);
                    const v = p.variants.find(
                      (v) => v.size === fit(d.fits, +e.target.value),
                    );
                    select(v?.stock ? v.id : null);
                  }}
                />
              </label>
              {(cm || requested !== null) && (
                <strong role="status">
                  {size
                    ? "Suggested frame: " +
                      size +
                      (!suggestion
                        ? " · Not offered on this bike"
                        : !suggestion.stock
                          ? " · Sold out"
                          : " · In stock")
                    : "Enter 90–205 cm"}
                </strong>
              )}
            </div>
          )}
          <div className="sizeLabel">
            <b>{p.gears ? "Frame size" : "Size"}</b>
            <span role="status">
              {variant
                ? variant.size + " · " + variant.stock + " in stock"
                : hasStock
                  ? "Choose an available size"
                  : "All sizes sold out"}
            </span>
          </div>
          <div className="row sizeChoice">
            {p.variants.map((v) => (
              <button
                className={"pill " + (variant?.id === v.id ? "selected" : "")}
                aria-pressed={v.id === variant?.id}
                disabled={!v.stock}
                key={v.id}
                onClick={() => select(v.id)}
              >
                {v.size}
              </button>
            ))}
          </div>
          <button
            className="btn lime"
            disabled={!variant || busy}
            onClick={() =>
              variant &&
              auth(returnPath) &&
              run(
                "cart",
                { variant: variant.id, delta: 1 },
                () => location.assign("/cart"),
                false,
              )
            }
          >
            <ShoppingBag />{" "}
            {busy
              ? "Updating…"
              : !variant
                ? hasStock
                  ? "Choose a size"
                  : "Out of stock"
                : "Add to cart"}
          </button>
          {!d.user && (
            <p className="fine">
              Sign in to add items. We’ll keep your size selected.
            </p>
          )}
          {!!p.gears && (
            <>
              <label>
                <MapPin size={18} /> Check delivery
                <input
                  inputMode="numeric"
                  placeholder="6-digit pincode"
                  maxLength={6}
                  value={pin}
                  onChange={(e) => code(e.target.value.replace(/\D/g, ""))}
                />
              </label>
              {pin.length === 6 && (
                <b
                  role="status"
                  className={d.pins.includes(pin) ? "success" : "error"}
                >
                  {d.pins.includes(pin)
                    ? "Delivery available"
                    : "Cycle delivery unavailable"}
                </b>
              )}
              <details>
                <summary>Served pincodes</summary>
                <p>{d.pins.join(", ")}</p>
              </details>
            </>
          )}
        </div>
      </div>
      <section className="block">
        <h3>
          Reviews {p.count ? "· ★ " + p.rating + " (" + p.count + ")" : ""}
        </h3>
        {d.summary && (
          <div className="panel">
            <b>Customers say</b>
            <p>{d.summary.text}</p>
            {d.summary.tags.join(" · ")}
            <p>AI-generated from customer reviews</p>
          </div>
        )}
        {!p.count && (
          <p>No reviews yet. Buyers can review their purchases here.</p>
        )}
        {d.canReview && (
          <form
            className="stack panel"
            onSubmit={(e) => {
              const f = fields(e);
              run("review", { id: p.id, rating: +f.rating, body: f.body });
            }}
          >
            <label>
              Rating
              <select name="rating">
                {[5, 4, 3, 2, 1].map((n) => (
                  <option key={n} value={n}>
                    {n} stars
                  </option>
                ))}
              </select>
            </label>
            <label>
              Review
              <textarea required minLength={3} maxLength={600} name="body" />
            </label>
            <button className="btn" disabled={busy}>
              Post review
            </button>
          </form>
        )}
        {d.reviews.map((r, i) => (
          <article className="line" key={i}>
            <b>
              {r.name} · {"★".repeat(r.rating)}
            </b>
            <p>{r.body}</p>
          </article>
        ))}
      </section>
    </>
  );
}
function Login({ signup }: { signup: boolean }) {
  const { run, busy, d } = useShop(),
    params = useSearchParams();
  const [reveal, show] = useState(false);
  const next = params.get("next") || "/account";
  const target =
    /^\/[a-z0-9/?=&-]*$/i.test(next) && !next.startsWith("//")
      ? next
      : "/account";
  if (d.user) return <Account />;
  return (
    <form
      className="panel stack narrow"
      onSubmit={(e) =>
        run(
          signup ? "signup" : "login",
          fields(e),
          () => location.replace(target),
          false,
        )
      }
    >
      <h2>{signup ? "Create account" : "Sign in"}</h2>
      {target.startsWith("/product/") && (
        <p>
          Your selection is saved. After signing in, you can review it before
          adding it to your cart.
        </p>
      )}
      {signup && (
        <label>
          Name
          <input name="name" autoComplete="name" maxLength={64} required />
        </label>
      )}
      <label>
        Email
        <input type="email" name="email" autoComplete="email" required />
      </label>
      <label>
        Password
        <input
          type={reveal ? "text" : "password"}
          name="password"
          minLength={8}
          maxLength={128}
          placeholder="At least 8 characters"
          autoComplete={signup ? "new-password" : "current-password"}
          required
        />
      </label>
      <label className="check">
        <input
          type="checkbox"
          checked={reveal}
          onChange={(e) => show(e.target.checked)}
        />
        Show password
      </label>
      <button className="btn lime" disabled={busy}>
        {busy ? "Please wait…" : signup ? "Create account" : "Sign in"}{" "}
        <ArrowRight />
      </button>
      <Link
        className="under"
        href={
          (signup ? "/login" : "/signup") +
          "?next=" +
          encodeURIComponent(target)
        }
      >
        {signup ? "Already registered? Sign in" : "Create account"}
      </Link>
    </form>
  );
}
function Account() {
  const { d, run } = useShop();
  return (
    <div className="stack narrow panel">
      <h2>{d.user?.name}</h2>
      <p>{d.user?.email}</p>
      {d.user?.admin && (
        <Link className="btn" href="/admin">
          Store admin
        </Link>
      )}
      <Link className="btn" href="/orders">
        Order history
      </Link>
      <Link className="btn" href="/saved">
        Wishlist
      </Link>
      <button
        className="under"
        onClick={() => run("logout", {}, () => location.replace("/"), false)}
      >
        Sign out
      </button>
    </div>
  );
}
function Cart({ checkout }: { checkout: boolean }) {
  const { d, run, busy, notify } = useShop();
  const [removed, undo] = useState<{
    variant: number;
    qty: number;
    label: string;
  } | null>(null);
  const [service, add] = useState(false),
    [pin, code] = useState(""),
    [city, setCity] = useState(""),
    [locating, setLocating] = useState(false);
  const items = d.cart.map((item) => {
    const p = d.products.find((p) =>
      p.variants.some((v) => v.id === item.variant),
    )!;
    return { ...item, p, v: p.variants.find((v) => v.id === item.variant)! };
  });
  const hasBike = items.some((i) => i.p.gears),
    total = items.reduce((s, i) => s + i.p.price * i.qty, service ? 399 : 0);
  const blocked = hasBike && pin.length === 6 && !d.pins.includes(pin);
  function locate() {
    if (!navigator.geolocation)
      return notify("Location unavailable. Enter your address manually.");
    setLocating(true);
    const fail = () => {
      setLocating(false);
      notify("Could not find your address. Enter it manually.");
    };
    navigator.geolocation.getCurrentPosition(
      async ({ coords }) => {
        try {
          const r = await fetch(
            "https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=" +
              coords.latitude.toFixed(3) +
              "&longitude=" +
              coords.longitude.toFixed(3) +
              "&localityLanguage=en",
            { signal: AbortSignal.timeout(8000) },
          );
          const x = await r.json();
          if (!x.city && !x.locality) return fail();
          setCity(x.city || x.locality);
          code(x.postcode || "");
          setLocating(false);
          if (!x.postcode) notify("Please add your pincode.");
        } catch {
          fail();
        }
      },
      fail,
      { timeout: 10000 },
    );
  }
  const restore = removed && (
    <div className="restore">
      <span role="status">{removed.label} removed.</span>
      <button
        disabled={busy}
        onClick={() =>
          run("cart", { variant: removed.variant, delta: removed.qty }, () =>
            undo(null),
          )
        }
      >
        Undo
      </button>
    </div>
  );
  if (!items.length)
    return (
      <>
        <h1>Your cart</h1>
        {restore}
        <Empty text="Your cart is empty." />
      </>
    );
  const mismatch = items.some((i) => i.qty > i.v.stock);
  return (
    <>
      <div className="steps">
        <Link href="/cart" aria-current={!checkout ? "step" : undefined}>
          1 · Cart
        </Link>
        <ArrowRight />
        <span aria-current={checkout ? "step" : undefined}>2 · Delivery</span>
        <ArrowRight />3 · Confirmation
      </div>
      <h1>{checkout ? "Checkout" : "Your cart"}</h1>
      {restore}
      <div className="split">
        <div>
          {items.map(({ p, v, qty }) => (
            <div className="line cartLine" key={v.id}>
              <Link href={"/product/" + p.id + "?variant=" + v.id}>
                <img src={photo(p)} alt={p.name} />
              </Link>
              <div className="stack">
                <b>
                  {p.name} · {v.size}
                </b>
                {checkout ? (
                  "Qty " + qty
                ) : (
                  <div className="row">
                    <button
                      aria-label={"Decrease " + p.name + " " + v.size}
                      disabled={busy || qty === 1}
                      onClick={() => run("cart", { variant: v.id, delta: -1 })}
                    >
                      <Minus />
                    </button>
                    {qty}
                    <button
                      aria-label={"Increase " + p.name + " " + v.size}
                      disabled={busy || qty >= v.stock}
                      onClick={() => run("cart", { variant: v.id, delta: 1 })}
                    >
                      <Plus />
                    </button>
                    <button
                      aria-label={"Remove " + p.name + " " + v.size}
                      disabled={busy}
                      onClick={() =>
                        run("cart", { variant: v.id, delta: -qty }, () =>
                          undo({
                            variant: v.id,
                            qty,
                            label: p.name + " · " + v.size,
                          }),
                        )
                      }
                    >
                      <Trash2 />
                    </button>
                  </div>
                )}
                {qty > v.stock && <strong>Only {v.stock} left</strong>}
              </div>
              <b>{money(p.price * qty)}</b>
            </div>
          ))}
          {!checkout && (
            <Link className="under" href="/shop">
              <ArrowLeft /> Continue shopping
            </Link>
          )}
          {checkout && (
            <Link className="under" href="/cart">
              Edit cart
            </Link>
          )}
        </div>
        <form
          className="panel stack"
          onSubmit={(e) => {
            const f = fields(e);
            if (checkout)
              run(
                "checkout",
                {
                  expected: total,
                  service,
                  address: f.address + ", " + city,
                  pin,
                },
                (r) => location.replace("/orders/" + r.order + "?success=1"),
                false,
              );
          }}
        >
          <h3>{checkout ? "Delivery" : "Summary"}</h3>
          {checkout && (
            <>
              <label>
                House and street
                <input
                  name="address"
                  minLength={6}
                  maxLength={150}
                  autoComplete="street-address"
                  required
                />
              </label>
              <label>
                City
                <input
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  autoComplete="address-level2"
                  required
                  maxLength={70}
                />
              </label>
              <label>
                Pincode
                <input
                  value={pin}
                  maxLength={6}
                  onChange={(e) => code(e.target.value.replace(/\D/g, ""))}
                  aria-invalid={blocked}
                  aria-describedby="deliveryStatus"
                  inputMode="numeric"
                  autoComplete="postal-code"
                  pattern="[1-9][0-9]{5}"
                  required
                />
              </label>
              <div id="deliveryStatus" role="status">
                {blocked ? (
                  <strong className="error">
                    Cycle delivery unavailable at this pincode. Enter another
                    address or remove the bike.
                  </strong>
                ) : hasBike && pin.length === 6 ? (
                  <strong className="success">
                    Delivery available at {pin}
                  </strong>
                ) : null}
              </div>
              {hasBike && (
                <details>
                  <summary>Served pincodes</summary>
                  <p>{d.pins.join(", ")}</p>
                </details>
              )}
              <button
                type="button"
                className="under"
                disabled={locating}
                onClick={locate}
              >
                <LocateFixed />
                {locating ? "Locating…" : "Use my location"}
              </button>
              <span>
                Optional. Shares approximate coordinates with BigDataCloud for
                address lookup.
              </span>
              {hasBike && (
                <label className="check">
                  <input
                    type="checkbox"
                    checked={service}
                    onChange={(e) => add(e.target.checked)}
                  />{" "}
                  Assembly &amp; first service · ₹399
                </label>
              )}
            </>
          )}
          <div className="bill">
            <div className="between">
              Items ({items.reduce((sum, item) => sum + item.qty, 0)})
              <span>{money(total - (service ? 399 : 0))}</span>
            </div>
            {service && (
              <div className="between">
                Assembly &amp; service<span>₹399</span>
              </div>
            )}
          </div>
          <div className="between" aria-live="polite">
            <b>Total</b>
            <h4>{money(total)}</h4>
          </div>
          {checkout ? (
            <>
              <p>Demo payment only. No money will be charged.</p>
              <button
                className="btn lime"
                disabled={
                  busy || blocked || items.some((i) => i.qty > i.v.stock)
                }
              >
                {busy ? "Processing…" : "Simulate payment"} <ArrowRight />
              </button>
            </>
          ) : mismatch ? (
            <strong className="error">
              Adjust unavailable quantities before checkout.
            </strong>
          ) : (
            <Link className="btn lime" href="/checkout">
              Checkout <ArrowRight />
            </Link>
          )}
        </form>
      </div>
    </>
  );
}
function Orders({ id = 0 }: { id?: number }) {
  const { d } = useShop(),
    params = useSearchParams();
  const list = d.orders.filter((o) => !id || id === o.id);
  return (
    <>
      <h2>
        {id && params.has("success")
          ? "Order confirmed"
          : id
            ? "Order details"
            : "Orders"}
      </h2>
      {!!id && params.has("success") && (
        <div role="status" className="notice">
          <Check /> Order saved. No money was charged.
        </div>
      )}
      {!list.length && <Empty text="No orders yet." />}
      {list.map((o) => (
        <article className="panel order" key={o.id}>
          <div className="between">
            <h4>#{o.id}</h4>
            <b>{money(o.total)}</b>
          </div>
          <p>{o.created.slice(0, 10)} · Demo payment</p>
          {o.items.map((l, i) => (
            <div className="line between" key={i}>
              <span>
                {l.qty} × {l.name} · {l.size}
              </span>
              {money(l.qty * l.price)}
            </div>
          ))}
          {o.service && <p>Assembly &amp; first service · ₹399</p>}
          <p>
            {o.address} · {o.pin}
          </p>
          {!d.user?.admin && !id && (
            <Link className="under" href={"/orders/" + o.id}>
              Order details
            </Link>
          )}
        </article>
      ))}
      {id > 0 && (
        <Link href="/orders" className="under">
          All orders
        </Link>
      )}
    </>
  );
}
function Admin() {
  const { d, run, busy, notify } = useShop();
  const [panel, show] = useState("Products"),
    [edit, select] = useState<Product | null | undefined>(),
    [search, set] = useState("");
  const low = d.products.flatMap((p) =>
    p.variants
      .filter((v) => v.stock <= 1)
      .map((v) => p.name + " · " + v.size + " (" + v.stock + ")"),
  );
  const sold = new Map<string, number>();
  d.orders
    .flatMap((o) => o.items)
    .forEach((i) => sold.set(i.name, (sold.get(i.name) || 0) + i.qty));
  if (edit !== undefined)
    return <Editor product={edit} close={() => select(undefined)} />;
  return (
    <>
      <div className="between">
        <h1>Store admin</h1>
        <button className="btn lime" onClick={() => select(null)}>
          <Plus /> Add product
        </button>
      </div>
      <div className="grid">
        {[
          ["Sales", money(d.orders.reduce((s, o) => s + o.total, 0))],
          ["Orders", d.orders.length],
          [
            "Best seller",
            [...sold.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] || "—",
          ],
          ["Low stock", low.length],
        ].map(([text, value]) => (
          <div className="panel" key={text}>
            <small>{text}</small>
            <h4>{value}</h4>
          </div>
        ))}
      </div>
      {low.length > 0 && <p>{low.join(" · ")}</p>}
      <div className="filters row">
        {["Products", "Orders", "Delivery", "Stratiq"].map((t) => (
          <button
            key={t}
            className={"pill " + (t === panel ? "selected" : "")}
            onClick={() => show(t)}
          >
            {t}
          </button>
        ))}
      </div>
      {panel === "Products" ? (
        <>
          <input
            aria-label="Find product"
            placeholder="Find product"
            value={search}
            onChange={(e) => set(e.target.value)}
          />
          {d.products
            .filter((p) => p.name.toLowerCase().includes(search.toLowerCase()))
            .reverse()
            .map((p) => (
              <div className="line between" key={p.id}>
                <div>
                  <b>{p.name}</b>
                  <p>
                    {summary(p)} · {money(p.price)} ·{" "}
                    {p.variants.reduce((s, v) => s + v.stock, 0)} in stock
                  </p>
                </div>
                <button className="pill" onClick={() => select(p)}>
                  Edit
                </button>
              </div>
            ))}
        </>
      ) : panel === "Orders" ? (
        <Orders />
      ) : panel === "Delivery" ? (
        <div className="stack">
          <form
            className="row"
            onSubmit={(e) => {
              const form = e.currentTarget;
              run("pin", fields(e), () => {
                form.reset();
                notify("Pincode saved");
              });
            }}
          >
            <input
              name="pin"
              required
              pattern="[1-9][0-9]{5}"
              placeholder="Pincode"
            />
            <button className="btn" disabled={busy}>
              Add pincode
            </button>
          </form>
          <div className="row">
            {d.pins.map((pin) => (
              <button
                key={pin}
                className="pill"
                disabled={busy}
                onClick={() => run("pin", { pin, remove: true })}
              >
                {pin} <X size={14} />
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div className="panel stack">
          <h3>Ride Signals</h3>
          <p>
            Which frame sizes could run out next? Download your stock, open
            carts and last seven days of sales, then load the file in Stratiq to
            simulate a restock.
          </p>
          <div className="row">
            <a className="btn lime" href="/api/ride-signals" download>
              Download snapshot
            </a>
            <a
              className="under"
              href={
                (process.env.NEXT_PUBLIC_STRATIQ_URL ||
                  "https://stratiq.webyor.com") + "/ride-signals"
              }
              target="_blank"
              rel="noreferrer"
            >
              Launch Ride Signals <ArrowUpRight />
            </a>
          </div>
          <h3>Marketing metrics</h3>
          <p>
            Download daily totals by category, then import the CSV into a
            Stratiq workspace. Leads count distinct shoppers with cart activity
            or purchases that day. Conversion is the share who ordered. Revenue
            includes assembly fees, in INR.
          </p>
          <a className="btn" download href="/api/stratiq">
            Download Stratiq CSV
          </a>
          <a
            className="under"
            href="https://stratiq.webyor.com"
            target="_blank"
            rel="noreferrer"
          >
            Open Stratiq <ArrowUpRight />
          </a>
          <span>
            Aggregate data only. No customer details or automatic uploads.
          </span>
        </div>
      )}
    </>
  );
}
function Editor({
  product: p,
  close,
}: {
  product: Product | null;
  close: () => void;
}) {
  const { run, notify, busy, d } = useShop();
  const [category, set] = useState(p?.category || "Road"),
    [image, choose] = useState(p?.photo || photos[0]);
  const sizes = p ? p.variants.map((v) => v.size) : options(category, "");
  return (
    <form
      className="stack"
      onSubmit={(e) => {
        const f = fields(e);
        run(
          "product",
          {
            id: p?.id,
            category,
            name: f.name,
            description: f.description,
            price: +f.price,
            gears: +f.gears || 0,
            photo: image,
            ...(p
              ? {
                  stockChanges: p.variants
                    .filter((v) => +f[v.size] !== v.stock)
                    .map((v) => ({
                      size: v.size,
                      stock: +f[v.size],
                      version: v.stockVersion,
                    })),
                }
              : { variants: sizes.map((size) => ({ size, stock: +f[size] })) }),
          },
          () => {
            notify("Product saved");
            close();
          },
        );
      }}
    >
      <button type="button" onClick={close} className="under">
        <ArrowLeft /> Cancel
      </button>
      <h2>{p ? "Edit" : "Add"} product</h2>
      <div className="split">
        <div className="stack">
          <label>
            Product name
            <input required name="name" maxLength={64} defaultValue={p?.name} />
          </label>
          <label>
            Category
            <select
              value={category}
              disabled={!!p}
              onChange={(e) => {
                set(e.target.value);
                choose(
                  d.products.find((x) => x.category === e.target.value)!.photo,
                );
              }}
            >
              {categories.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </label>
          <label>
            Price (₹)
            <input
              name="price"
              required
              type="number"
              min={1}
              max={1000000}
              defaultValue={p?.price}
            />
          </label>
          {bikes.includes(category) && (
            <label>
              Gears
              <input
                name="gears"
                required
                type="number"
                min={1}
                max={40}
                defaultValue={p?.gears || 7}
              />
            </label>
          )}
          <label>
            Description
            <textarea
              name="description"
              required
              minLength={5}
              maxLength={400}
              defaultValue={p?.description}
            />
          </label>
          <b>Stock by size</b>
          {p && (
            <p className="fine">
              Only quantities you change will update inventory.
            </p>
          )}
          <div className="row sizes">
            {sizes.map((s, i) => (
              <label key={s}>
                {s}
                <input
                  required
                  name={s}
                  type="number"
                  min="0"
                  max="9999"
                  defaultValue={p?.variants[i].stock ?? 3}
                />
              </label>
            ))}
          </div>
        </div>
        <div>
          <b>Choose a catalog photo</b>
          <div className="thumbs">
            {Array.from(new Set(photos)).map((id) => (
              <button
                type="button"
                key={id}
                aria-label={"Photo " + id}
                aria-pressed={id === image}
                onClick={() => choose(id)}
              >
                <img alt="" src={"/media/" + id + ".jpg"} />
              </button>
            ))}
          </div>
        </div>
      </div>
      <button className="btn lime" disabled={busy}>
        Save product
      </button>
    </form>
  );
}
