import { current, db, loadData } from "../../lib/db";
import { redirect, notFound } from "next/navigation";
import Store from "../Store";
export const dynamic = "force-dynamic";
export default async function Page({
  params,
}: {
  params: Promise<{ path?: string[] }>;
}) {
  const path = (await params).path || [];
  const [view = "home", slug] = path,
    id = Number(slug) || 0;
  if (
    path.length > 2 ||
    (slug &&
      (!["product", "orders"].includes(view) || !/^\d{1,9}$/.test(slug))) ||
    ![
      "home",
      "product",
      "orders",
      "cart",
      "checkout",
      "saved",
      "admin",
      "login",
      "signup",
      "finder",
      "compare",
      "shop",
      "account",
    ].includes(view)
  )
    notFound();
  const user = await current((await db()).q);
  if (
    !user &&
    ["cart", "checkout", "orders", "saved", "admin", "account"].includes(view)
  )
    redirect("/login?next=/" + path.join("/"));
  if (view === "admin" && !user?.admin) notFound();
  const data = await loadData(view, id, user);
  if (
    (view === "product" && !data.products.some((x) => x.id === id)) ||
    (view === "orders" && slug && !data.orders.some((x) => x.id === id))
  )
    notFound();
  return <Store key={view + id} data={data} view={view} id={id} />;
}
