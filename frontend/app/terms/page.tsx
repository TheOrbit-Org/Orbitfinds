import type { Metadata } from "next";
import Link from "next/link";
import { MarketingFooter } from "@/components/layout/MarketingFooter";
import { MarketingNavbar } from "@/components/layout/MarketingNavbar";
import { PRODUCT_NAME, TERMS_VERSION } from "@/lib/config";

export const metadata: Metadata = {
  title: "Terms & Rules",
  description: `Terms of Use, community rules, and disclaimers governing ${PRODUCT_NAME}.`,
  alternates: { canonical: "/terms" },
};

export default function TermsPage() {
  return (
    <div>
      <MarketingNavbar />
      <main className="mkt-container" style={{ padding: "56px 24px 80px", maxWidth: "880px" }}>
        <span className="eyebrow">LEGAL · VERSION {TERMS_VERSION} · LAST UPDATED DEC 2026</span>
        <h1 style={{ fontSize: "38px", margin: "10px 0 20px", letterSpacing: "-0.04em" }}>
          Terms &amp; Platform Rules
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
              1. theorbit.in Ecosystem Membership
            </h2>
            <p style={{ margin: 0 }}>
              Accounts accessed through {PRODUCT_NAME} are unified{" "}
              <a
                href="https://theorbit.in"
                target="_blank"
                rel="noopener noreferrer"
                style={{ textDecoration: "underline", fontWeight: 600 }}
              >
                theorbit.in
              </a>{" "}
              Orbit Member accounts. By signing up or using {PRODUCT_NAME}, you agree to these Terms, our{" "}
              <Link href="/privacy" style={{ textDecoration: "underline", fontWeight: 600 }}>
                Privacy Policy
              </Link>
              , and the ecosystem-wide <strong>theorbit.in</strong> rules.
            </p>
          </section>

          <section>
            <h2 style={{ color: "var(--text)", fontSize: "17px", margin: "0 0 6px" }}>
              2. Account Integrity
            </h2>
            <p style={{ margin: 0 }}>
              Authentication is handled through our central OIDC identity provider. You are responsible for keeping
              your account credentials secure, providing accurate information, and avoiding duplicate or fraudulent
              accounts. We may suspend or restrict accounts that violate these rules or pose security risks.
            </p>
          </section>

          <section>
            <h2 style={{ color: "var(--text)", fontSize: "17px", margin: "0 0 6px" }}>
              3. Third-Party Software &amp; Verification Disclaimer
            </h2>
            <p style={{ margin: 0 }}>
              {PRODUCT_NAME} indexes and organizes links to third-party open-source repositories, tools, APIs, and free
              services. Automated and manual checks (including licence status and <code>CAUTION</code> notes) are
              provided strictly for informational purposes.{" "}
              <strong>
                We do not execute third-party code and cannot guarantee that any external repository, release, or binary
                is free of bugs, vulnerabilities, or malware.
              </strong>{" "}
              Always inspect source code, licences, and release signatures independently before installing or running
              third-party software.
            </p>
          </section>

          <section>
            <h2 style={{ color: "var(--text)", fontSize: "17px", margin: "0 0 6px" }}>
              4. Submissions, Curation &amp; Editorial Discretion
            </h2>
            <p style={{ margin: 0 }}>
              Submitted listings must point to official project websites or repositories and must not misrepresent
              ownership, pricing, or licensing. We reserve the flexible right to review, categorize, annotate, flag,
              decline, update, or remove any listing or user-submitted content at any time to maintain catalog quality
              and safety.
            </p>
          </section>

          <section>
            <h2 style={{ color: "var(--text)", fontSize: "17px", margin: "0 0 6px" }}>
              5. Acceptable Use
            </h2>
            <p style={{ margin: 0 }}>
              You may not use {PRODUCT_NAME} to abuse APIs, bypass rate limits, perform unauthorized scraping or SSRF
              probing, artificially inflate rankings/metrics, distribute malicious links, or interfere with service
              availability.
            </p>
          </section>

          <section>
            <h2 style={{ color: "var(--text)", fontSize: "17px", margin: "0 0 6px" }}>
              6. Open-Source License &amp; Trademarks
            </h2>
            <p style={{ margin: 0 }}>
              The public source code of {PRODUCT_NAME} is licensed under the{" "}
              <a
                href="https://github.com/TheOrbit-Org/Orbitfinds/blob/main/LICENSE"
                target="_blank"
                rel="noopener noreferrer"
                style={{ textDecoration: "underline", fontWeight: 600 }}
              >
                GNU Affero General Public License v3.0 (AGPL-3.0)
              </a>
              . The names &ldquo;Orbit&rdquo;, &ldquo;Orbit Finds&rdquo;, logos, and <strong>theorbit.in</strong>{" "}
              domains remain protected trademarks and are not licensed for unauthorized forks or endorsements.
            </p>
          </section>

          <section>
            <h2 style={{ color: "var(--text)", fontSize: "17px", margin: "0 0 6px" }}>
              7. Availability, Liability &amp; Updates
            </h2>
            <p style={{ margin: 0 }}>
              {PRODUCT_NAME} is provided &ldquo;as is&rdquo; and &ldquo;as available&rdquo; without warranties of any
              kind. To the fullest extent permitted by law, Orbit and its maintainers are not liable for any indirect,
              incidental, or consequential damages arising from use of the platform or third-party links. We may evolve
              features, policies, and these Terms at any time by updating the version above; continued use constitutes
              acceptance of the updated Terms.
            </p>
          </section>

          <section>
            <h2 style={{ color: "var(--text)", fontSize: "17px", margin: "0 0 6px" }}>
              8. Contact &amp; Takedown Requests
            </h2>
            <p style={{ margin: 0 }}>
              For listing corrections, trademark concerns, security reports, or takedown requests, reach out via our{" "}
              <Link href="/contact" style={{ textDecoration: "underline", fontWeight: 600 }}>
                Contact page
              </Link>{" "}
              or email{" "}
              <a href="mailto:admin@theorbit.in" style={{ textDecoration: "underline", fontWeight: 600 }}>
                admin@theorbit.in
              </a>
              .
            </p>
          </section>
        </article>
      </main>
      <MarketingFooter />
    </div>
  );
}
