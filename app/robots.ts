import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: ["/", "/shop", "/finder", "/compare", "/product/"],
      disallow: ["/admin", "/account", "/cart", "/checkout", "/orders", "/api/"],
    },
    sitemap: "https://pedalpoint.webyor.com/sitemap.xml",
  };
}
