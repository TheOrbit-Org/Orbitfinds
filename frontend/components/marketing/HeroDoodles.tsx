"use client";

export function HeroDoodles() {
  return (
    <div className="hero-doodles" aria-hidden="true">
      {/* 1. Search pill sketch (top-left) */}
      <svg className="hd hd-1" viewBox="0 0 116 44">
        <rect x="4" y="6" width="108" height="32" rx="16" className="hd-fill" />
        <circle cx="24" cy="22" r="7" />
        <path d="M29 27l5 5" />
        <path d="M44 22h50" className="hd-accent" />
      </svg>

      {/* 2. Folder stack (top-left-inner) */}
      <svg className="hd hd-2" viewBox="0 0 74 52">
        <path d="M8 15h20l5 6h33v23H8z" className="hd-fill" />
        <path d="M16 11h16l4 4" className="hd-muted" />
        <circle cx="56" cy="14" r="4" className="hd-coral" />
      </svg>

      {/* 3. Hand-drawn zigzag crown & burst (upper-center-left) */}
      <svg className="hd hd-3" viewBox="0 0 64 42">
        <path d="M7 33l8-19 11 13 9-18 10 17 11-12-3 19z" className="hd-amber" />
        <path d="M11 37h42" className="hd-muted" />
      </svg>

      {/* 4. Terminal CLI box (upper-center-right) */}
      <svg className="hd hd-4" viewBox="0 0 82 58">
        <rect x="5" y="6" width="72" height="46" rx="10" className="hd-fill" />
        <path d="M5 18h72" className="hd-muted" />
        <circle cx="15" cy="12" r="2.2" className="hd-coral" />
        <circle cx="23" cy="12" r="2.2" className="hd-amber-dot" />
        <path d="M18 29l9 6-9 6M33 41h18" />
      </svg>

      {/* 5. Angled code snippet card with rays (top-right) */}
      <svg className="hd hd-5" viewBox="0 0 92 64">
        <path d="M62 8l6-5M72 15l8-1M69 24l6 5" className="hd-amber" />
        <g transform="rotate(-7 42 36)">
          <rect x="10" y="14" width="60" height="40" rx="9" className="hd-fill" />
          <path d="M29 28l-8 6 8 6M51 28l8 6-8 6M43 25l-6 18" />
        </g>
      </svg>

      {/* 6. Tiny launching rocket (far-right-upper) */}
      <svg className="hd hd-6" viewBox="0 0 68 68">
        <g transform="rotate(32 34 34)">
          <path d="M34 9c9 10 12 22 10 34H24c-2-12 1-24 10-34z" className="hd-fill" />
          <circle cx="34" cy="26" r="4.5" className="hd-steel-dot" />
          <path d="M24 35l-8 8 8 1M44 35l8 8-8 1" className="hd-coral-stroke" />
          <path d="M29 48l5 9 5-9" className="hd-amber" />
        </g>
      </svg>

      {/* 7. Analytics bar chart card (left-mid-upper) */}
      <svg className="hd hd-7" viewBox="0 0 76 62">
        <rect x="6" y="7" width="64" height="48" rx="11" className="hd-fill" />
        <rect x="18" y="31" width="9" height="14" rx="2" className="hd-coral-fill" />
        <rect x="33" y="23" width="9" height="22" rx="2" className="hd-coral-fill" />
        <rect x="48" y="17" width="9" height="28" rx="2" className="hd-coral-fill" />
      </svg>

      {/* 8. Hand-drawn loop swirl (left-mid) */}
      <svg className="hd hd-8" viewBox="0 0 68 54">
        <path d="M8 42c16-2 29-14 25-24-3-8-14-6-13 3 2 11 19 14 39-3" className="hd-muted" />
        <path d="M51 15l8 3-2 8" className="hd-muted" />
      </svg>

      {/* 9. Database stacked cylinders (far-left-lower) */}
      <svg className="hd hd-9" viewBox="0 0 66 70">
        <ellipse cx="33" cy="16" rx="22" ry="8" className="hd-fill" />
        <path d="M11 16v36c0 4.5 9.8 8 22 8s22-3.5 22-8V16" className="hd-fill" />
        <path d="M11 28c0 4.5 9.8 8 22 8s22-3.5 22-8M11 40c0 4.5 9.8 8 22 8s22-3.5 22-8" />
        <circle cx="45" cy="22" r="2.2" className="hd-coral" />
      </svg>

      {/* 10. Gear / config cog (right-mid) */}
      <svg className="hd hd-10" viewBox="0 0 60 60">
        <path
          d="M27 8h6l1.5 5.5a15 15 0 0 1 4.2 1.8l5-2.9 4.2 4.2-2.9 5a15 15 0 0 1 1.8 4.2L52 27v6l-5.5 1.5a15 15 0 0 1-1.8 4.2l2.9 5-4.2 4.2-5-2.9a15 15 0 0 1-4.2 1.8L33 52h-6l-1.5-5.5a15 15 0 0 1-4.2-1.8l-5 2.9-4.2-4.2 2.9-5a15 15 0 0 1-1.8-4.2L8 33v-6l5.5-1.5a15 15 0 0 1 1.8-4.2l-2.9-5 4.2-4.2 5 2.9a15 15 0 0 1 4.2-1.8z"
          className="hd-steel"
        />
        <circle cx="30" cy="30" r="6.5" />
      </svg>

      {/* 11. Curved dashed pointer arrow (inner-right near CTA) */}
      <svg className="hd hd-11" viewBox="0 0 86 58">
        <path d="M10 14c22-6 46 2 57 25" className="hd-dashed" />
        <path d="M58 34l9 6 4-10" className="hd-coral-stroke" />
        <circle cx="10" cy="14" r="3.5" className="hd-coral" />
      </svg>

      {/* 12. Speedometer / metric dial (right-lower-mid) */}
      <svg className="hd hd-12" viewBox="0 0 74 56">
        <path d="M12 43a25 25 0 0 1 50 0z" className="hd-fill" />
        <path d="M21 43a16 16 0 0 1 32 0" className="hd-coral-stroke" />
        <path d="M37 43l11-14" />
        <circle cx="37" cy="43" r="3.5" className="hd-coral" />
      </svg>

      {/* 13. Potted workspace plant (bottom-left) */}
      <svg className="hd hd-13" viewBox="0 0 58 68">
        <path d="M19 41h20l-3 19H22z" className="hd-fill" />
        <path d="M29 41V22M29 33c-9-2-14-9-12-16 8 1 13 7 12 16zM29 29c9-3 14-10 12-17-8 2-13 8-12 17zM29 22c-4-7-2-13 3-16 3 4 3 10-3 16z" />
      </svg>

      {/* 14. Verification shield (bottom-left-center) */}
      <svg className="hd hd-14" viewBox="0 0 56 62">
        <path d="M28 8l18 7v15c0 12-8 21-18 25-10-4-18-13-18-25V15z" className="hd-fill" />
        <path d="M20 31l6 6 12-13" className="hd-coral-stroke" />
      </svg>

      {/* 15. Git fork / node graph (bottom-center) */}
      <svg className="hd hd-15" viewBox="0 0 88 48">
        <path d="M16 14v20M16 24c16 0 18-10 34-10h18M16 24c14 0 18 12 36 12" className="hd-muted" />
        <circle cx="16" cy="14" r="4.5" className="hd-coral" />
        <circle cx="16" cy="34" r="4.5" className="hd-steel-dot" />
        <circle cx="68" cy="14" r="4.5" className="hd-amber-dot" />
        <circle cx="52" cy="36" r="4.5" className="hd-fill" />
      </svg>

      {/* 16. Steaming coffee cup (bottom-right-inner) */}
      <svg className="hd hd-16" viewBox="0 0 64 62">
        <path d="M23 15c-2-4 2-7 0-10M33 15c-2-4 2-7 0-10" className="hd-muted" />
        <rect x="14" y="21" width="29" height="27" rx="6" className="hd-fill" />
        <path d="M43 27h6a5 5 0 0 1 0 10h-6" />
        <path d="M15 31h27" className="hd-coral-stroke" />
      </svg>

      {/* 17. Self-hosted cloud node (bottom-right) */}
      <svg className="hd hd-17" viewBox="0 0 84 56">
        <path d="M23 41h39a11 11 0 0 0 2-21.8A16 16 0 0 0 33 14a13 13 0 0 0-10 27z" className="hd-fill" />
        <path d="M32 30l5 5 13-12" className="hd-steel" />
      </svg>

      {/* 18. Paper plane API call (top-center) */}
      <svg className="hd hd-18" viewBox="0 0 72 52">
        <path d="M8 26l54-17-16 34-12-11-26-6z" className="hd-fill" />
        <path d="M62 9L34 32v11l7-7" className="hd-muted" />
      </svg>

      {/* 19. Small loose plus / ring / burst accents */}
      <svg className="hd hd-19" viewBox="0 0 34 34">
        <path d="M17 5v24M5 17h24" className="hd-amber" />
      </svg>
      <svg className="hd hd-20" viewBox="0 0 40 40">
        <circle cx="20" cy="20" r="11" className="hd-dashed" />
        <circle cx="20" cy="20" r="3" className="hd-coral" />
      </svg>
      <svg className="hd hd-21" viewBox="0 0 36 36">
        <path d="M8 10l6 6M18 5v8M28 10l-6 6" className="hd-coral-stroke" />
      </svg>
    </div>
  );
}
