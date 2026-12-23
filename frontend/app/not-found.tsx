import Link from "next/link";
import { MarketingNavbar } from "@/components/layout/MarketingNavbar";

export default function NotFound() {
  return (
    <div>
      <MarketingNavbar />
      <main className="mkt-container" style={{ padding: "100px 24px", textAlign: "center" }}>
        <span className="badge">404 · NOT FOUND</span>
        <h1 style={{ fontSize: "42px", margin: "14px 0 10px", letterSpacing: "-0.04em" }}>Page not found</h1>
        <p style={{ color: "var(--text-2)", marginBottom: "24px" }}>
          The page or project you requested does not exist or has moved.
        </p>
        <div style={{ display: "flex", justifyContent: "center", gap: "10px" }}>
          <Link href="/" className="btn btn-glass">Go home</Link>
          <Link href="/discover" className="btn btn-primary">Explore Discover →</Link>
        </div>
      </main>
    </div>
  );
}
