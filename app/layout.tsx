import "@fontsource/barlow-condensed/700-italic.css";
import "@fontsource/barlow-condensed/800-italic.css";
import "@fontsource-variable/manrope";
import "./style.css";
import "./ride.css";
export const metadata = {
  metadataBase: new URL("https://pedalpoint.webyor.com"),
  authors: [
    { name: "Santanu Mohapatra", url: "https://github.com/Santanu55555" },
  ],
  icons: { icon: "/icon.svg" },
  title: "PedalPoint — Find your ride",
  description:
    "Explore bicycles and gear, compare rides and find your frame size.",
  openGraph: {
    type: "website",
    title: "PedalPoint — Find your ride",
    description:
      "Explore bicycles and gear, compare rides and find your frame size.",
    siteName: "PedalPoint",
    images: [
      {
        url: "/og-preview.jpg",
        width: 1200,
        height: 630,
        alt: "PedalPoint — Find your ride",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "PedalPoint — Find your ride",
    description:
      "Explore bicycles and gear, compare rides and find your frame size.",
    images: ["/og-preview.jpg"],
  },
};
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
