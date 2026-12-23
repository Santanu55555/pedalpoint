import { db, current } from "../../../lib/db";
export async function GET() {
  const user = await current();
  if (!user) return new Response("Unauthorized", { status: 401 });
  if (!user.admin) return new Response("Admin only", { status: 403 });
  const { q } = await db();
  const variants =
    await q(`select v.id,p.name,p.category,p.price,v.size,v.stock,
   coalesce((select sum(qty)::int from cart where variant=v.id),0) as carts,
   coalesce((select sum(qty)::int from items i join orders o on i.orderid=o.id
   where i.product=p.id and i.size=v.size and o.created>=now()-interval '7 days'),0) as sold
   from variants v join products p on p.id=v.product order by v.id`);
  return Response.json(
    { format: "pedalpoint.v1", asOf: new Date().toISOString(), variants },
    {
      headers: {
        "Content-Disposition": 'attachment; filename="ride-signals.json"',
        "Cache-Control": "no-store",
      },
    },
  );
}
