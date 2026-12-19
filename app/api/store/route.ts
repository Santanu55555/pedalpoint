import { NextRequest, NextResponse } from "next/server";
import { randomBytes } from "node:crypto";
import { z } from "zod";
import { db, password, matches, current, digest, Query } from "../../../lib/db";
import { bikes, categories } from "../../../lib/types";
import { photos } from "../../../lib/seed";
import { recommend, summarize } from "../../../lib/advisor";

class Invalid extends Error {
  constructor(
    msg: string,
    public status = 400,
  ) {
    super(msg);
  }
}
function check(ok: unknown, msg: string, status = 400): asserts ok {
  if (!ok) throw new Invalid(msg, status);
}
const positive = z.number().int().min(1).max(1000000000);
const label = z.string().trim().min(1).max(64);
const pinCode = z.string().regex(/^[1-9]\d{5}$/);
async function limit(q: Query, key: string, max: number) {
  const [{ hits }] = await q<{ hits: number }>(
    `insert into attempts values ($1,1,now()+interval '10 minutes') on conflict(key) do update set
 hits=case when attempts.expires<now() then 1 else attempts.hits+1 end,
 expires=case when attempts.expires<now() then excluded.expires else attempts.expires end returning hits`,
    [digest(key)],
  );
  check(hits <= max, "Too many requests. Try again in 10 minutes.", 429);
}
export async function POST(req: NextRequest) {
  try {
    check(
      req.headers.get("content-type")?.startsWith("application/json"),
      "Expected JSON.",
      415,
    );
    const origin = req.headers.get("origin");
    check(
      !origin || new URL(origin).host === req.headers.get("host"),
      "Invalid origin.",
      403,
    );
    const body = await req.text();
    check(body.length < 16000, "Request too large.");
    const b = z.record(z.string(), z.unknown()).parse(JSON.parse(body));
    const action = b.action;
    const { q, transaction } = await db();
    const session = (token: string) => {
      const r = NextResponse.json({ ok: true });
      r.cookies.set("pedal", token, {
        httpOnly: true,
        sameSite: "lax",
        path: "/",
        maxAge: token ? 1209600 : 0,
        secure:
          req.nextUrl.protocol === "https:" ||
          req.headers.get("x-forwarded-proto") === "https",
      });
      return r;
    };
    if (action === "signup" || action === "login") {
      const email = z
          .string()
          .trim()
          .email()
          .max(254)
          .parse(b.email)
          .toLowerCase(),
        pass = z.string().min(8).max(128).parse(b.password);
      await limit(q, "auth:" + email, 15);
      let id: number;
      if (action === "signup") {
        const name = label.parse(b.name);
        const [row] = await q<{ id: number }>(
          "insert into users(name,email,hash) values($1,$2,$3) on conflict do nothing returning id",
          [name, email, await password(pass)],
        );
        check(row, "This email is already registered. Sign in instead.", 409);
        id = row.id;
      } else {
        const [user] = await q<{ id: number; hash: string }>(
          "select id,hash from users where email=$1",
          [email],
        );
        check(
          user && (await matches(pass, user.hash)),
          "Check your email and password.",
          401,
        );
        id = user.id;
      }
      const token = randomBytes(32).toString("hex");
      await q(
        `with expired as (delete from sessions where expires<now())
        insert into sessions(token,userid) values($1,$2)`,
        [digest(token), id],
      );
      return session(token);
    }
    if (action === "logout") {
      await q("delete from sessions where token=$1", [
        digest(req.cookies.get("pedal")?.value || ""),
      ]);
      return session("");
    }
    if (action === "recommend") {
      await limit(q, "finder:" + (req.headers.get("x-real-ip") || "local"), 60);
      const { cm, budget, use } = z
        .object({
          cm: z.number().min(90).max(205),
          budget: positive,
          use: z.enum(bikes),
        })
        .parse(b);
      return NextResponse.json(await recommend(q, cm, budget, use));
    }
    const user = await current(q);
    check(user, "Please sign in.", 401);
    const uid = user.id;
    if (action === "save") {
      const id = positive.parse(b.id);
      if (b.saved === true)
        await q(
          "insert into saved select $1,id from products where id=$2 on conflict do nothing",
          [uid, id],
        );
      else
        await q("delete from saved where userid=$1 and product=$2", [uid, id]);
    } else if (action === "cart") {
      const variant = positive.parse(b.variant),
        delta = z.number().int().min(-10).max(10).parse(b.delta);
      await transaction(async (tx) => {
        await tx("select id from users where id=$1 for update", [uid]);
        const [v] = await tx<{ stock: number; qty: number }>(
          "select stock,coalesce(qty,0) qty from variants left join cart on variant=id and userid=$1 where id=$2",
          [uid, variant],
        );
        check(v, "Unknown item.");
        const qty = v.qty + delta;
        if (qty <= 0)
          await tx("delete from cart where userid=$1 and variant=$2", [
            uid,
            variant,
          ]);
        else {
          check(
            qty <= v.stock && qty <= 10,
            "Quantity exceeds available stock or the limit of 10.",
          );
          await tx(
            `with interest_added as (
              insert into interest(source,userid)
              select category,$1 from products join variants on products.id=product
              where variants.id=$2 and $4::boolean on conflict do nothing
            )
            insert into cart values($1,$2,$3)
            on conflict(userid,variant) do update set qty=excluded.qty`,
            [uid, variant, qty, delta > 0],
          );
        }
      });
    } else if (action === "checkout") {
      const { pin, address, service, expected } = z
        .object({
          pin: pinCode,
          address: z.string().trim().min(8).max(250),
          service: z.boolean(),
          expected: positive,
        })
        .parse(b);
      const order = await transaction(async (tx) => {
        await tx("select id from users where id=$1 for update", [uid]);
        const lines = await tx<{
          variant: number;
          qty: number;
          stock: number;
          price: number;
          name: string;
          product: number;
          size: string;
          gears: number;
          category: string;
        }>(
          `select variant,qty,stock,price,name,product,size,gears,category from cart c join variants v on c.variant=v.id join products p on p.id=v.product where userid=$1 order by variant for update`,
          [uid],
        );
        check(lines.length, "Your cart is empty.");
        if (lines.some((l) => l.gears))
          check(
            (await tx("select pin from pins where pin=$1 for share", [pin]))
              .length,
            "Cycle delivery is unavailable at this pincode.",
          );
        else check(!service, "Assembly requires a bike.");
        const total = lines.reduce(
          (s, l) => s + l.price * l.qty,
          service ? 399 : 0,
        );
        check(
          total === expected,
          "Your cart changed. Refresh and review the total.",
          409,
        );
        // The rows above are locked. Batch the writes regardless of cart
        // length and assign assembly to the first bike exactly once.
        const assembly = service ? lines.find((line) => line.gears) : null;
        const items = lines.map((line) => {
          check(
            line.stock >= line.qty,
            line.name + " has insufficient stock.",
            409,
          );
          return {
            ...line,
            revenue: line.price * line.qty + (line === assembly ? 399 : 0),
          };
        });
        const [{ id }] = await tx<{ id: number }>(
          "insert into orders(userid,address,pin,total,service) values ($1,$2,$3,$4,$5) returning id",
          [uid, address, pin, total, service],
        );
        await tx(
          `with lines as (
            select * from jsonb_to_recordset($1::text::jsonb) as l(
              variant int, product int, qty int, name text, price int, size text, category text, revenue int
            )
          ), recorded as (
            insert into sales(orderid,source,userid,revenue)
            select $2,category,$3,revenue from lines
          ), purchased as (
            insert into items(orderid,product,name,price,size,qty)
            select $2,product,name,price,size,qty from lines
          ), deducted as (
            update variants v set stock=v.stock-l.qty, stock_version=v.stock_version+1
            from lines l where v.id=l.variant
          )
          delete from cart where userid=$3`,
          [JSON.stringify(items), id, uid],
        );
        return id;
      });
      return NextResponse.json({ order });
    } else if (action === "review") {
      const { id, rating, body } = z
        .object({
          id: positive,
          rating: z.number().int().min(1).max(5),
          body: z.string().trim().min(3).max(600),
        })
        .parse(b);
      const rows = await q(
        `insert into reviews(userid,product,rating,body) select $1::int,$2::int,$3::int,$4::text where exists(select 1 from orders join items on orderid=orders.id where userid=$1 and product=$2) on conflict do nothing returning product`,
        [uid, id, rating, body],
      );
      check(rows.length, "Only verified buyers can review once.", 403);
      await summarize(q, id);
    } else {
      check(user.admin, "Administrator access required.", 403);
      if (action === "pin") {
        const pin = pinCode.parse(b.pin);
        await q(
          b.remove === true
            ? "delete from pins where pin=$1"
            : "insert into pins values ($1) on conflict do nothing",
          [pin],
        );
      } else if (action === "product") {
        const p = z
          .object({
            id: positive.optional(),
            name: label,
            category: z.enum(categories),
            price: positive.max(1000000),
            gears: z.number().int().min(0).max(40),
            photo: z.number(),
            description: z.string().trim().min(5).max(400),
            variants: z
              .array(
                z.object({
                  size: label,
                  stock: z.number().int().min(0).max(9999),
                }),
              )
              .min(1)
              .max(10)
              .optional(),
            stockChanges: z
              .array(
                z.object({
                  size: label,
                  stock: z.number().int().min(0).max(9999),
                  version: z.number().int().nonnegative().max(2147483647),
                }),
              )
              .max(10)
              .default([]),
          })
          .parse(b);
        check(
          photos.includes(p.photo) &&
            bikes.includes(p.category) === p.gears > 0,
          "Choose a photo and valid gears.",
        );
        check(
          p.id
            ? !p.variants || !p.stockChanges.length
            : p.variants && !p.stockChanges.length,
          "Use initial quantities for new products and versioned adjustments for edits.",
        );
        const quantities = p.variants ?? p.stockChanges;
        check(
          new Set(quantities.map((v) => v.size)).size === quantities.length,
          "Sizes must be unique.",
        );
        await transaction(async (tx) => {
          const args = [
            p.name,
            p.category,
            p.price,
            p.gears,
            p.photo,
            p.description,
          ];
          const [row] = p.id
            ? await tx<{ id: number }>(
                "update products set name=$1,category=$2,price=$3,gears=$4,photo=$5,description=$6 where id=$7 and category=$2 returning id",
                [...args, p.id],
              )
            : await tx<{ id: number }>(
                "insert into products(name,category,price,gears,photo,description) values($1,$2,$3,$4,$5,$6) returning id",
                args,
              );
          check(row, "Invalid product.");
          if (!p.id) {
            for (const v of p.variants!)
              await tx(
                "insert into variants(product,size,stock) values($1,$2,$3)",
                [row.id, v.size, v.stock],
              );
            return;
          }
          // Older clients submit a full snapshot. Never apply unversioned stock
          // edits, even when the rest of the product is valid.
          for (const v of p.variants ?? []) {
            const [same] = await tx(
              "select id from variants where product=$1 and size=$2 and stock=$3",
              [row.id, v.size, v.stock],
            );
            check(
              same,
              "Inventory differs from this form. Nothing saved. Reload the page and review stock.",
              409,
            );
          }
          for (const v of p.stockChanges) {
            const [updated] = await tx(
              "update variants set stock=$1, stock_version=stock_version+1 where product=$2 and size=$3 and stock_version=$4 returning id",
              [v.stock, row.id, v.size, v.version],
            );
            check(
              updated,
              "Stock changed for size " +
                v.size +
                ". Nothing saved. Reload the page and review the latest quantities.",
              409,
            );
          }
        });
      } else throw new Invalid("Unknown action.");
    }
    return NextResponse.json({ ok: true });
  } catch (e) {
    if (e instanceof Invalid)
      return NextResponse.json({ error: e.message }, { status: e.status });
    if (e instanceof z.ZodError || e instanceof SyntaxError)
      return NextResponse.json(
        { error: "Check the required fields and try again." },
        { status: 400 },
      );
    console.error(
      "Store request failed",
      e instanceof Error ? e.name : "unknown",
    );
    return NextResponse.json(
      { error: "Store unavailable. Try again shortly." },
      { status: 500 },
    );
  }
}
