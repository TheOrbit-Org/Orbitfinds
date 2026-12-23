"use client";

import Link from "next/link";
import type { CSSProperties } from "react";
import { useAuth } from "@/components/layout/AuthProvider";

export function SubmitCtaLink({
  children,
  className,
  style,
}: {
  children: React.ReactNode;
  className?: string;
  style?: CSSProperties;
}) {
  const { session } = useAuth();
  const href = session ? "/dashboard/submit" : "/login?next=%2Fdashboard%2Fsubmit";

  return (
    <Link href={href} className={className} style={style}>
      {children}
    </Link>
  );
}
