import postgres from "postgres";
import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { categories, Customer, Data } from "./types";
import { products, sizes, pins, options } from "./seed";
import { cookies } from "next/headers";
import path from "node:path";
import fs from "node:fs";

export type Query = <T = Record<string, unknown>>(
  sql: string,
  args?: (string | number | boolean | null)[],
) => Promise<T[]>;
type Store = {
  q: Query;
  transaction: <T>(fn: (q: Query) => Promise<T>) => Promise<T>;
};
const cache = globalThis as typeof globalThis & { pedal?: Promise<Store> };
export function db() {
  return (cache.pedal ??= connect().catch((error) => {
    delete cache.pedal;
    throw error;
  }));
}
export const digest = (s: string) =>
  createHash("sha256").update(s).digest("hex");
const derive = promisify(scrypt);
export async function password(
  raw: string,
  salt = randomBytes(16).toString("hex"),
) {
  return salt + ":" + ((await derive(raw, salt, 64)) as Buffer).toString("hex");
}
export async function matches(raw: string, encoded: string) {
  const got = await password(raw, encoded.split(":")[0]);
  return timingSafeEqual(Buffer.from(got), Buffer.from(encoded));
}
async function connect(): Promise<Store> {
  let store: Store;
  const email = process.env.PP_ADMIN_EMAIL?.trim().toLowerCase(),
    pass = process.env.PP_ADMIN_PASSWORD;
  const bootstrapAdmin = email && pass && pass.length >= 12 ? email : null;
  if (process.env.DATABASE_URL && process.env.PP_TEST !== "yes") {
    const sql = postgres(process.env.DATABASE_URL, {
      max: 3,
      prepare: false,
      idle_timeout: 60,
    });
    const wrap =
      (s: typeof sql | postgres.TransactionSql): Query =>
      async <T>(query: string, args: Parameters<Query>[1] = []) =>
        Array.from(await s.unsafe(query, args)) as T[];
    store = {
      q: wrap(sql),
      transaction: async <T>(fn: (q: Query) => Promise<T>) =>
        (await sql.begin((tx) => fn(wrap(tx)))) as T,
    };
    // Check the current migration and seed in one read. Existing stores
    // must not take an advisory lock or run DDL on every cold start.
    try {
      const [state] = await store.q<{ ready: boolean }>(
        `select exists(select from products)
           and exists(select from pg_attribute where attrelid=to_regclass('variants')
                      and attname='stock_version' and not attisdropped)
           and ($1::text is null or exists(select from users where email=$1)) as ready`,
        [bootstrapAdmin],
      );
      if (state.ready) return store;
    } catch (error) {
      // A new database has no products/users tables yet.
      if ((error as { code?: string }).code !== "42P01") {
        await sql.end();
        throw error;
      }
    }
  } else {
    if (process.env.VERCEL)
      throw Error("Provision PostgreSQL and set DATABASE_URL");
    const dir = path.resolve(
      ".data",
      process.env.PP_TEST === "yes"
        ? "test"
        : process.env.PP_PREVIEW === "1"
          ? "preview"
          : "shop",
    );
    fs.mkdirSync(dir, { recursive: true });
    const { PGlite } = await import("@electric-sql/pglite");
    const local = new PGlite(process.env.PP_TEST === "yes" ? "memory://" : dir);
    await local.waitReady;
    store = {
      q: async <T>(sql: string, args?: unknown[]) =>
        (await local.query<T>(sql, args)).rows,
      transaction: (fn) =>
        local.transaction((tx) =>
          fn(
            async <T>(sql: string, args?: unknown[]) =>
              (await tx.query<T>(sql, args)).rows,
          ),
        ),
    };
  }
  await store.transaction(async (q) => {
    if (process.env.DATABASE_URL && process.env.PP_TEST !== "yes")
      await q("select pg_advisory_xact_lock(73888586)");
    for (const s of schema.split(";")) if (s.trim()) await q(s);
    if (!(await q("select 1 from products limit 1")).length) {
      for (const [low, high, size] of sizes)
        await q("insert into fits values ($1,$2,$3)", [low, high, size]);
      for (const pin of pins) await q("insert into pins values ($1)", [pin]);
      for (const [name, kind, price, gears, photo, description] of products) {
        const cat = categories[kind];
        const [{ id }] = await q<{ id: number }>(
          "insert into products(name,category,price,gears,photo,description) values($1,$2,$3,$4,$5,$6) returning id",
          [name, cat, price, gears, photo, description],
        );
        let count = 2;
        for (const size of options(cat, name))
          await q(
            "insert into variants(product,size,stock) values ($1,$2,$3)",
            [id, size, count++],
          );
      }
    }
    if (
      bootstrapAdmin &&
      pass &&
      !(await q("select id from users where email=$1", [bootstrapAdmin])).length
    ) {
      await q(
        "insert into users(name,email,hash,admin) values('Store admin',$1,$2,true) on conflict do nothing",
        [bootstrapAdmin, await password(pass)],
      );
    }
  });
  return store;
}
const schema = `
create table if not exists users(id serial primary key,name text not null,email text unique not null,hash text not null,admin boolean not null default false);
create table if not exists sessions(token text primary key,userid integer references users(id),expires timestamptz default now()+interval '14 days');
create table if not exists fits(low int,high int,size text primary key);
create table if not exists pins(pin text primary key);
create table if not exists products(id serial primary key, name text not null,category text not null,price integer check(price>0),gears int,photo int,description text);
create table if not exists variants(id serial primary key,product integer references products(id),size text,stock integer not null check(stock>=0),unique(product,size));
alter table variants add column if not exists stock_version integer not null default 0;
create table if not exists cart(userid integer references users(id),variant integer references variants(id),qty int check(qty between 1 and 10),primary key(userid,variant));
create table if not exists saved(userid integer references users(id),product integer references products(id),primary key(userid,product));
create table if not exists orders(id serial primary key,userid integer references users(id),address text,pin text,total integer,service boolean,created timestamptz default now());
create table if not exists items(orderid integer references orders(id),product integer references products(id),name text,price integer,size text,qty int);
create table if not exists reviews(userid integer references users(id),product integer references products(id),rating int check(rating between 1 and 5),body text,created timestamptz default now(),primary key(userid,product));
create table if not exists summaries(product integer primary key references products(id),n integer,summary jsonb);
create table if not exists interest(day date default (now() at time zone 'Asia/Kolkata')::date,source text,userid integer references users(id),primary key(day,source,userid));
create table if not exists sales(orderid integer references orders(id),source text,userid integer references users(id),revenue integer,created timestamptz default now());
create table if not exists attempts(key text primary key,hits integer,expires timestamptz);
`;
export async function current(q?: Query) {
  const token = (await cookies()).get("pedal")?.value;
  if (!token) return null;
  q ??= (await db()).q;
  return (
    (
      await q<Customer>(
        "select id,name,email,admin from users join sessions on users.id=userid where token=$1 and expires>now()",
        [digest(token)],
      )
    )[0] || null
  );
}
// Only static SQL fragments go into these queries. Bind request data separately.
export const productFields = `p.*,
  (select jsonb_agg(jsonb_build_object('id',id,'size',size,'stock',stock,'stockVersion',stock_version)
                    order by id) from variants where product=p.id) variants,
  coalesce((select round(avg(rating),1)::float from reviews where product=p.id),0) rating,
  (select count(*)::int from reviews where product=p.id) count`;

function productFilter(view: string) {
  switch (view) {
    case "home":
    case "shop":
    case "admin":
      return "true";
    case "compare":
      return "p.gears > 0";
    case "product":
      return "p.id=args.target";
    case "cart":
    case "checkout":
      return "p.id in (select v.product from cart c join variants v on c.variant=v.id where c.userid=args.shopper)";
    case "saved":
      return "p.id in (select product from saved where userid=args.shopper)";
    default:
      return null;
  }
}

// One statement gives the page a consistent snapshot without serial network
// round trips for variants, reviews, inventory, and the shopper's own data.
export async function loadData(
  view: string,
  id: number,
  user: Customer | null,
): Promise<Data> {
  const data: Data = {
    products: [],
    pins: [],
    fits: [],
    user,
    cart: [],
    saved: [],
    orders: [],
    reviews: [],
    summary: null,
    canReview: false,
  };
  const fields: string[] = [];
  const filter = productFilter(view);
  if (filter)
    fields.push(`array(select row_to_json(product) from
    (select ${productFields} from products p where ${filter} order by p.id) product) products`);
  if (["product", "checkout", "admin"].includes(view))
    fields.push("array(select pin from pins order by pin) pins");
  if (view === "product" || view === "finder")
    fields.push("array(select row_to_json(f) from fits f order by low) fits");
  if (view === "product") {
    fields.push(
      `array(select json_build_object('name',name,'body',body,'rating',rating)
             from reviews join users on users.id=userid where product=args.target order by created desc) reviews`,
      `(select summary from summaries where product=args.target
        and n=(select count(*) from reviews where product=args.target)) summary`,
    );
    if (user)
      fields.push(`(exists(select from items join orders on orders.id=orderid
      where product=args.target and userid=args.shopper) and not exists(
      select from reviews where product=args.target and userid=args.shopper)) as "canReview"`);
  }
  if (user) {
    fields.push(
      `array(select json_build_object('variant',variant,'qty',qty)
             from cart where userid=args.shopper order by variant) cart`,
      "array(select product from saved where userid=args.shopper) saved",
    );
    const admin = view === "admin" && user.admin;
    if (admin || view === "orders") {
      fields.push(`array(select row_to_json(receipt) from (
        select id,total,created::text,service,address,pin,
          (select jsonb_agg(jsonb_build_object('name',name,'qty',qty,'price',price,'size',size))
           from items where orderid=o.id) items
        from orders o ${admin ? "" : "where userid=args.shopper and (args.target=0 or id=args.target)"} order by id desc
      ) receipt) orders`);
    }
  }
  if (!fields.length) return data;
  const { q } = await db();
  const [page] = await q<{ payload: Partial<Data> }>(
    `select row_to_json(page) as payload from (values ($1::int,$2::int)) as args(target,shopper)
     cross join lateral (select ${fields.join(",\n")}) page`,
    [id, user?.id ?? null],
  );
  return { ...data, ...page.payload };
}
