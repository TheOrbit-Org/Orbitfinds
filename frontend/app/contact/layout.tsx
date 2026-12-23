import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Contact & Report Listing",
  description: "Report an incorrect listing, broken link, or archived repository, or contact the Orbit Finds team.",
  alternates: { canonical: "/contact" },
};

export default function ContactLayout({ children }: { children: React.ReactNode }) {
  return children;
}
