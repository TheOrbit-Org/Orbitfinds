"use client";

import { AnimatePresence, domAnimation, LazyMotion, m, MotionConfig } from "framer-motion";
import { usePathname } from "next/navigation";
import { ORBIT_EASE } from "@/lib/motion";

export function MotionProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  return (
    <LazyMotion features={domAnimation}>
      <MotionConfig reducedMotion="user">
        <AnimatePresence mode="wait" initial={false}>
          <m.div
            key={pathname.startsWith("/dashboard") ? "dashboard" : pathname.startsWith("/admin") ? "admin" : pathname}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.22, ease: ORBIT_EASE }}
          >
            {children}
          </m.div>
        </AnimatePresence>
      </MotionConfig>
    </LazyMotion>
  );
}
