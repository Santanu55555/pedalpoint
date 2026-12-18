import { PGlite } from "@electric-sql/pglite";
import postgres from "postgres";
import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { categories, Customer, Data, Product, Order, Review } from "./types";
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
  return (cache.pedal ??= connect());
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
  if (process.env.DATABASE_URL && process.env.PP_TEST !== "yes") {
    const sql = postgres(process.env.DATABASE_URL, {
      max: 3,
      prepare: false,
      idle_timeout: 15,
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
    const email = process.env.PP_ADMIN_EMAIL?.trim().toLowerCase(),
      pass = process.env.PP_ADMIN_PASSWORD;
    if (
      email &&
      pass &&
      pass.length >= 12 &&
      !(await q("select id from users where email=$1", [email])).length
    ) {
      await q(
        "insert into users(name,email,hash,admin) values('Store admin',$1,$2,true) on conflict do nothing",
        [email, await password(pass)],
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
export async function current(q: Query) {
  const token = (await cookies()).get("pedal")?.value;
  if (!token) return null;
  return (
    (
      await q<Customer>(
        "select id,name,email,admin from users join sessions on users.id=userid where token=$1 and expires>now()",
        [digest(token)],
      )
    )[0] || null
  );
}
export async function catalog(q: Query) {
  return q<Product>(`select p.*,
   (select jsonb_agg(jsonb_build_object('id',id,'size',size,'stock',stock,'stockVersion',stock_version) order by id) from variants where product=p.id) variants,
   coalesce((select round(avg(rating),1)::float from reviews where product=p.id),0) rating,
   (select count(*)::int from reviews where product=p.id) count
   from products p order by p.id`);
}
export async function loadData(
  view: string,
  id: number,
  user: Customer | null,
): Promise<Data> {
  const { q } = await db();
  const data: Data = {
    products: await catalog(q),
    pins: (await q<{ pin: string }>("select pin from pins order by pin")).map(
      (x) => x.pin,
    ),
    fits: await q("select * from fits order by low"),
    user,
    cart: [],
    saved: [],
    orders: [],
    reviews: [],
    summary: null,
    canReview: false,
  };
  if (view === "product") {
    data.reviews = await q<Review>(
      "select name,body,rating from reviews join users on users.id=userid where product=$1 order by created desc",
      [id],
    );
    data.summary =
      (
        await q<{ summary: Data["summary"] }>(
          "select summary from summaries where product=$1 and n=$2",
          [id, data.reviews.length],
        )
      )[0]?.summary || null;
    data.canReview =
      !!user &&
      !!(
        await q(
          "select 1 from items join orders on orders.id=orderid where product=$1 and userid=$2",
          [id, user.id],
        )
      ).length &&
      !(
        await q("select 1 from reviews where product=$1 and userid=$2", [
          id,
          user.id,
        ])
      ).length;
  }
  if (user) {
    data.cart = await q(
      "select variant,qty from cart where userid=$1 order by variant",
      [user.id],
    );
    data.saved = (
      await q<{ product: number }>(
        "select product from saved where userid=$1",
        [user.id],
      )
    ).map((x) => x.product);
    const admin = view === "admin" && user.admin;
    if (admin || view === "orders")
      data.orders = await q<Order>(
        `select id,total,created::text,service,address,pin,
  (select jsonb_agg(jsonb_build_object('name',name,'qty',qty,'price',price,'size',size)) from items where orderid=o.id) items from orders o ${admin ? "" : "where userid=$1"} order by id desc`,
        admin ? [] : [user.id],
      );
  }
  return data;
}
