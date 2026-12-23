import type { Metadata } from "next";
import Link from "next/link";
import { MarketingFooter } from "@/components/layout/MarketingFooter";
import { MarketingNavbar } from "@/components/layout/MarketingNavbar";
import { PRIVACY_VERSION, PRODUCT_NAME } from "@/lib/config";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description: `How ${PRODUCT_NAME} collects, protects, and uses data.`,
  alternates: { canonical: "/privacy" },
};

export default function PrivacyPage() {
  return (
    <div>
      <MarketingNavbar />
      <main className="mkt-container" style={{ padding: "56px 24px 80px", maxWidth: "880px" }}>
        <span className="eyebrow">PRIVACY · VERSION {PRIVACY_VERSION} · LAST UPDATED DEC 2026</span>
        <h1 style={{ fontSize: "38px", margin: "10px 0 20px", letterSpacing: "-0.04em" }}>
          Privacy Policy
        </h1>
        <article
          className="glass"
          style={{
            padding: "28px",
            borderRadius: "16px",
            display: "flex",
            flexDirection: "column",
            gap: "18px",
            color: "var(--text-2)",
            fontSize: "13.5px",
            lineHeight: 1.75,
          }}
        >
          <section>
            <h2 style={{ color: "var(--text)", fontSize: "17px", margin: "0 0 6px" }}>
              1. Unified Orbit Identity &amp; Consent
            </h2>
            <p style={{ margin: 0 }}>
              Whether you start on{" "}
              <a
                href="https://theorbit.in"
                target="_blank"
                rel="noopener noreferrer"
                style={{ textDecoration: "underline", fontWeight: 600 }}
              >
                theorbit.in
              </a>{" "}
              or directly inside {PRODUCT_NAME}, your login credentials and connected OAuth providers are managed
              solely by Orbit&rsquo;s central identity service. {PRODUCT_NAME} never stores your raw password.
            </p>
          </section>

          <section>
            <h2 style={{ color: "var(--text)", fontSize: "17px", margin: "0 0 6px" }}>
              2. Data We Store
            </h2>
            <p style={{ margin: 0 }}>
              To operate your workspace and keep the platform safe, {PRODUCT_NAME} stores: your Orbit subject ID,
              email and display name (when authenticated), consent version/timestamp, preferences, saved projects,
              collections, ideas, diagrams, submissions, and basic security/access logs (such as IP address and hashed
              device hints) for rate limiting and abuse prevention.
            </p>
          </section>

          <section>
            <h2 style={{ color: "var(--text)", fontSize: "17px", margin: "0 0 6px" }}>
              3. Search Analytics &amp; Anti-Manipulation
            </h2>
            <p style={{ margin: 0 }}>
              Search queries, zero-result feedback, and outbound click counts may be logged in anonymized form to
              improve search quality and ranking integrity. View, save, and click deduplication uses hashed request
              fingerprints rather than selling or sharing individual browsing profiles.
            </p>
          </section>

          <section>
            <h2 style={{ color: "var(--text)", fontSize: "17px", margin: "0 0 6px" }}>
              4. Optional Local Time &amp; Weather
            </h2>
            <p style={{ margin: 0 }}>
              The landing page uses your browser&rsquo;s local time and timezone (or optional device location only if
              you grant permission) to request live weather conditions from <strong>Open-Meteo</strong> for ambient
              visuals. Your precise location is never stored on {PRODUCT_NAME} servers.
            </p>
          </section>

          <section>
            <h2 style={{ color: "var(--text)", fontSize: "17px", margin: "0 0 6px" }}>
              5. What We Do Not Do
            </h2>
            <p style={{ margin: 0 }}>
              We do not sell your personal information, we do not run intrusive third-party ad trackers, and we do not
              expose passwords, OTPs, verification tokens, or reset tokens in application logs or browser responses.
            </p>
          </section>

          <section>
            <h2 style={{ color: "var(--text)", fontSize: "17px", margin: "0 0 6px" }}>
              6. Third-Party Links
            </h2>
            <p style={{ margin: 0 }}>
              External repositories, websites, and identity providers linked from {PRODUCT_NAME} operate under their
              own privacy policies and terms. We recommend reviewing them before sharing personal data.
            </p>
          </section>

          <section>
            <h2 style={{ color: "var(--text)", fontSize: "17px", margin: "0 0 6px" }}>
              7. Your Controls &amp; Policy Updates
            </h2>
            <p style={{ margin: 0 }}>
              You can manage saved tools, collections, diagrams, connected logins, and active sessions anytime inside{" "}
              <Link href="/dashboard/settings" style={{ textDecoration: "underline", fontWeight: 600 }}>
                Dashboard Settings
              </Link>
              . For data export or account deletion requests, please reach out via our{" "}
              <Link href="/contact" style={{ textDecoration: "underline", fontWeight: 600 }}>
                Contact page
              </Link>{" "}
              or email{" "}
              <a href="mailto:admin@theorbit.in" style={{ textDecoration: "underline", fontWeight: 600 }}>
                admin@theorbit.in
              </a>
              . We may revise this policy as features evolve by updating the version and date above.
            </p>
          </section>
        </article>
      </main>
      <MarketingFooter />
    </div>
  );
}
