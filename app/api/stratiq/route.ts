import { db, current } from "../../../lib/db";
export async function GET() {
  const user = await current();
  if (!user) return new Response("Unauthorized", { status: 401 });
  if (!user.admin) return new Response("Admin only", { status: 403 });
  const { q } = await db();
  const rows = await q<{
    day: string;
    source: string;
    leads: number;
    rate: number;
    revenue: number;
  }>(`
 with stats as (
 select day,source,userid,false paid,0 revenue from interest
 union all
 select (created at time zone 'Asia/Kolkata')::date,source,userid,true,revenue from sales
 )
 select day::text,source,count(distinct userid) leads,
 round(100.0*count(distinct userid) filter(where paid)/count(distinct userid),2) rate,
 sum(revenue) revenue from stats group by day,source order by day,source`);
  const csv = [
    "Date,Source,Leads,Conversion Rate,Revenue",
    ...rows.map((r) => [r.day, r.source, r.leads, r.rate, r.revenue].join(",")),
  ].join("\r\n");
  return new Response(csv + "\r\n", {
    headers: {
      "Content-Disposition":
        'attachment; filename="pedalpoint-stratiq-inr.csv"',
      "Content-Type": "text/csv;charset=utf-8",
      "Cache-Control": "private, no-store",
    },
  });
}
