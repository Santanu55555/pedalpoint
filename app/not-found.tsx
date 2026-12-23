import Link from "next/link";

export default function NotFound() {
  return (
    <main className="wrap" style={{ paddingBlock: "96px", textAlign: "center" }}>
      <h1>Page not found</h1>
      <p style={{ margin: "12px 0 24px", opacity: 0.78 }}>
        That route isn’t available on PedalPoint. Browse bikes or try the Bike
        Finder instead.
      </p>
      <div style={{ display: "flex", gap: 12, justifyContent: "center" }}>
        <Link className="btn lime" href="/shop">
          Browse shop
        </Link>
        <Link className="btn" href="/">
          Back home
        </Link>
      </div>
    </main>
  );
}
