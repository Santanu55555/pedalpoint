import "@fontsource/barlow-condensed/700-italic.css";
import "@fontsource/barlow-condensed/800-italic.css";
import "@fontsource-variable/manrope";
import "./style.css";
import "./ride.css";
export const metadata = {
  authors: [
    { name: "Santanu Mohapatra", url: "https://github.com/Santanu55555" },
  ],
  icons: { icon: "/icon.svg" },
  title: "PedalPoint — Find your ride",
  description:
    "Explore bicycles and gear, compare rides and find your frame size.",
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
