import type { Metadata } from "next";
import { current, db, loadData } from "../../lib/db";
import { redirect, notFound } from "next/navigation";
import Store from "../Store";
export const dynamic = "force-dynamic";

const SITE_URL = "https://pedalpoint.webyor.com";
const PUBLIC_META: Record<string, { path: string; title: string; description: string }> = {
  home: {
    path: "/",
    title: "PedalPoint — Find your ride",
    description: "Explore bicycles and gear, compare rides and find your frame size.",
  },
  shop: {
    path: "/shop",
    title: "Shop — PedalPoint",
    description: "Browse road, mountain, hybrid, and kids bicycles plus helmets and accessories.",
  },
  finder: {
    path: "/finder",
    title: "Bike Finder — PedalPoint",
    description: "Match your height, budget, and riding style to an in-stock frame size.",
  },
  compare: {
    path: "/compare",
    title: "Compare Bikes — PedalPoint",
    description: "Compare bike geometry, gears, categories, and pricing side by side.",
  },
};

export async function generateMetadata({
  params,
}: {
  params: Promise<{ path?: string[] }>;
}): Promise<Metadata> {
  const path = (await params).path || [];
  const [view = "home", slug] = path;
  const id = Number(slug) || 0;

  if (view === "product" && slug && /^\d{1,9}$/.test(slug)) {
    const canonicalPath = `/product/${id}`;
    try {
      const { q } = await db();
      const [row] = await q<{ name: string; description: string }>(
        "select name, description from products where id=$1",
        [id],
      );
      const title = row ? `${row.name} — PedalPoint` : "Product — PedalPoint";
      const description =
        row?.description ||
        "Inspect bike specs, frame sizing, and stock availability on PedalPoint.";
      return {
        title,
        description,
        alternates: { canonical: canonicalPath },
        openGraph: {
          type: "website",
          url: `${SITE_URL}${canonicalPath}`,
          title,
          description,
          siteName: "PedalPoint",
          images: [{ url: "/og-preview.jpg", width: 1200, height: 630, alt: title }],
        },
        twitter: { card: "summary_large_image", title, description, images: ["/og-preview.jpg"] },
      };
    } catch {
      return {
        title: "Product — PedalPoint",
        alternates: { canonical: canonicalPath },
        openGraph: {
          type: "website",
          url: `${SITE_URL}${canonicalPath}`,
          title: "Product — PedalPoint",
          siteName: "PedalPoint",
          images: [{ url: "/og-preview.jpg", width: 1200, height: 630, alt: "PedalPoint — Find your ride" }],
        },
        twitter: { card: "summary_large_image", title: "Product — PedalPoint", images: ["/og-preview.jpg"] },
      };
    }
  }

  const pub = PUBLIC_META[view];
  if (pub && path.length <= 1) {
    return {
      title: pub.title,
      description: pub.description,
      alternates: { canonical: pub.path },
      openGraph: {
        type: "website",
        url: `${SITE_URL}${pub.path === "/" ? "/" : pub.path}`,
        title: pub.title,
        description: pub.description,
        siteName: "PedalPoint",
        images: [{ url: "/og-preview.jpg", width: 1200, height: 630, alt: pub.title }],
      },
      twitter: { card: "summary_large_image", title: pub.title, description: pub.description, images: ["/og-preview.jpg"] },
    };
  }

  const canonicalPath = path.length ? `/${path.join("/")}` : "/";
  return {
    alternates: { canonical: canonicalPath },
    robots: { index: false, follow: false },
  };
}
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
  const user = await current();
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
