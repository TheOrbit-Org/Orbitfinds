import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Submit Your Project",
  description: "Register your open-source software, public API, or free online service for 3–5 business day human verification.",
  alternates: { canonical: "/submit" },
};

export default function SubmitLayout({ children }: { children: React.ReactNode }) {
  return children;
}
