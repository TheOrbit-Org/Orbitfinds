import type { Transition, Variants } from "framer-motion";

export const ORBIT_EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];

export const SPRING_GENTLE: Transition = {
  type: "spring",
  stiffness: 340,
  damping: 30,
};

export const PILL_SPRING: Transition = {
  type: "spring",
  bounce: 0.2,
  duration: 0.4,
};

export const staggerContainer: Variants = {
  hidden: {},
  show: {
    transition: {
      staggerChildren: 0.06,
    },
  },
};

export const fadeUpItem: Variants = {
  hidden: { opacity: 0, y: 16 },
  show: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.48, ease: ORBIT_EASE },
  },
};

export const sectionRevealProps = {
  initial: { opacity: 0, y: 24 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, margin: "-60px" },
  transition: { duration: 0.55, ease: ORBIT_EASE },
};
