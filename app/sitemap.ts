import type { MetadataRoute } from "next";

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: "https://pedalpoint.webyor.com/", priority: 1 },
    { url: "https://pedalpoint.webyor.com/shop", priority: 0.9 },
    { url: "https://pedalpoint.webyor.com/finder", priority: 0.8 },
    { url: "https://pedalpoint.webyor.com/compare", priority: 0.6 },
  ];
}
