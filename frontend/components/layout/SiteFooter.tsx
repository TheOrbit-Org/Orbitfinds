import Link from "next/link";

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <Link className="wordmark" href="/">
        <span>
          orbit<span className="wordmark-light"> finds</span>
        </span>
      </Link>
      <div className="footer-links">
        <Link href="/discover">Finds</Link>
        <Link href="/submit">Submit project</Link>
        <Link href="/verification">Verification</Link>
        <Link href="/about">About</Link>
        <Link href="/terms">Terms</Link>
        <Link href="/privacy">Privacy</Link>
      </div>
      <span>AN ORBIT PROJECT · 2026</span>
    </footer>
  );
}
