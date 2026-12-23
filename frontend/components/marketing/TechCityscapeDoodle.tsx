"use client";

import Link from "next/link";
import { useState } from "react";
import { useTheme } from "@/components/layout/ThemeProvider";
import { useLocalEnvironment } from "@/hooks/useLocalEnvironment";
import type { DayPhase, WeatherCondition } from "@/lib/environment";
import { CityCharacters } from "./CityCharacters";

const RAIN_DROPS = [
  { x: 95, y: 40, d: "0s" },
  { x: 185, y: 120, d: "-0.3s" },
  { x: 275, y: 65, d: "-0.7s" },
  { x: 375, y: 150, d: "-0.2s" },
  { x: 470, y: 55, d: "-0.9s" },
  { x: 560, y: 110, d: "-0.4s" },
  { x: 645, y: 35, d: "-0.8s" },
  { x: 755, y: 95, d: "-0.1s" },
  { x: 860, y: 50, d: "-0.6s" },
  { x: 965, y: 130, d: "-0.35s" },
  { x: 1065, y: 70, d: "-0.75s" },
  { x: 1165, y: 45, d: "-0.15s" },
  { x: 1265, y: 115, d: "-0.55s" },
  { x: 1365, y: 65, d: "-0.85s" },
];

const SNOW_FLAKES = [
  { x: 120, y: 40, d: "0s" },
  { x: 230, y: 90, d: "-1.2s" },
  { x: 340, y: 55, d: "-2.4s" },
  { x: 455, y: 110, d: "-0.7s" },
  { x: 580, y: 45, d: "-3.1s" },
  { x: 690, y: 85, d: "-1.8s" },
  { x: 810, y: 50, d: "-2.8s" },
  { x: 930, y: 100, d: "-0.4s" },
  { x: 1050, y: 60, d: "-1.9s" },
  { x: 1170, y: 95, d: "-3.5s" },
  { x: 1290, y: 45, d: "-0.9s" },
  { x: 1380, y: 80, d: "-2.1s" },
];

function SkyAtmosphere({ phase, weather }: { phase: DayPhase; weather: WeatherCondition }) {
  const isNight = phase === "night";
  const isOvercast = weather === "cloudy" || weather === "rain" || weather === "storm";

  return (
    <g className="sky-atmosphere" aria-hidden="true">
      {/* Evening golden-hour gentle horizon band */}
      {phase === "evening" && <rect x="0" y="0" width="1440" height="400" fill="url(#evening-horizon-wash)" />}

      {/* Morning rising sun (left sky) */}
      {phase === "morning" && !isOvercast && (
        <g className="celestial-sun" transform="translate(152, 82)">
          <circle cx="0" cy="0" r="18" className="sun-disk" />
          <g className="sun-rays">
            <line x1="0" y1="-26" x2="0" y2="-32" />
            <line x1="0" y1="26" x2="0" y2="32" />
            <line x1="-26" y1="0" x2="-32" y2="0" />
            <line x1="26" y1="0" x2="32" y2="0" />
            <line x1="-18" y1="-18" x2="-23" y2="-23" />
            <line x1="18" y1="-18" x2="23" y2="-23" />
            <line x1="-18" y1="18" x2="-23" y2="23" />
            <line x1="18" y1="18" x2="23" y2="23" />
          </g>
        </g>
      )}

      {/* Afternoon high sun */}
      {phase === "afternoon" && !isOvercast && (
        <g className="celestial-sun" transform="translate(1288, 56)">
          <circle cx="0" cy="0" r="17" className="sun-disk" />
          <g className="sun-rays">
            <line x1="0" y1="-24" x2="0" y2="-30" />
            <line x1="0" y1="24" x2="0" y2="30" />
            <line x1="-24" y1="0" x2="-30" y2="0" />
            <line x1="24" y1="0" x2="30" y2="0" />
            <line x1="-17" y1="-17" x2="-21" y2="-21" />
            <line x1="17" y1="-17" x2="21" y2="-21" />
          </g>
        </g>
      )}

      {/* Evening setting sun lower right */}
      {phase === "evening" && (
        <g className="celestial-sun is-sunset" transform="translate(1312, 118)">
          <circle cx="0" cy="0" r="20" className="sun-disk is-evening" />
          <g className="sun-rays">
            <line x1="-27" y1="0" x2="-34" y2="0" />
            <line x1="27" y1="0" x2="34" y2="0" />
            <line x1="0" y1="-27" x2="0" y2="-34" />
            <line x1="-19" y1="-19" x2="-24" y2="-24" />
            <line x1="19" y1="-19" x2="24" y2="-24" />
          </g>
        </g>
      )}

      {/* Night crescent moon + sparkles */}
      {isNight && (
        <>
          <g transform="translate(178, 72)">
            <path
              d="M8 -16 a17 17 0 1 0 14 25 a13 13 0 1 1 -14 -25 z"
              fill="#ffd233"
              stroke="#161616"
              strokeWidth="1.2"
            />
          </g>
          <g className="warm-layer sky-sparkles">
            <path d="M118 76 L120.5 83.5 L128 86 L120.5 88.5 L118 96 L115.5 88.5 L108 86 L115.5 83.5 Z" />
            <path d="M396 64 L398 70 L404 72 L398 74 L396 80 L394 74 L388 72 L394 70 Z" />
            <path d="M556 52 L557.8 57 L563 58.8 L557.8 60.5 L556 66 L554.2 60.5 L549 58.8 L554.2 57 Z" className="sky-spark-coral" />
            <path d="M786 60 L788.2 66.5 L795 68.5 L788.2 70.5 L786 77 L783.8 70.5 L777 68.5 L783.8 66.5 Z" />
            <path d="M1284 72 L1286.2 78.5 L1293 80.5 L1286.2 82.5 L1284 89 L1281.8 82.5 L1275 80.5 L1281.8 78.5 Z" />
          </g>
        </>
      )}

      {/* Drifting Cartoon Clouds */}
      {(isOvercast || weather === "fog") && (
        <g className="ink weather-clouds">
          <g className="weather-cloud-a">
            <path d="M230 74 h72 a14 14 0 0 0 -6 -26 a18 18 0 0 0 -34 -6 a15 15 0 0 0 -28 10 a12 12 0 0 0 -4 22 z" className="city-surface" />
          </g>
          <g className="weather-cloud-b">
            <path d="M980 56 h84 a15 15 0 0 0 -7 -28 a20 20 0 0 0 -38 -6 a16 16 0 0 0 -32 10 a13 13 0 0 0 -7 24 z" className="city-surface" />
          </g>
          <g className="weather-cloud-a" style={{ animationDelay: "-8s" }}>
            <path d="M490 54 h64 a12 12 0 0 0 -5 -22 a15 15 0 0 0 -29 -5 a13 13 0 0 0 -24 8 a10 10 0 0 0 -6 19 z" className="city-surface" />
          </g>
        </g>
      )}

      {/* Fog Mist Bands */}
      {weather === "fog" && (
        <g className="weather-fog">
          <path d="M40 246 Q 260 232 480 248 T 940 244 T 1390 250" fill="none" strokeWidth="10" strokeLinecap="round" />
          <path d="M120 306 Q 360 294 610 310 T 1090 304 T 1410 312" fill="none" strokeWidth="12" strokeLinecap="round" />
        </g>
      )}

      {/* Storm Lightning Bolt */}
      {weather === "storm" && (
        <polygon points="845,62 825,112 842,112 828,158 860,104 844,104" className="weather-lightning" />
      )}
    </g>
  );
}

function WeatherForeground({ weather }: { weather: WeatherCondition }) {
  if (weather === "rain" || weather === "storm") {
    return (
      <g className="weather-rain-layer" aria-hidden="true">
        {RAIN_DROPS.map((drop) => (
          <line
            key={`${drop.x}-${drop.y}`}
            x1={drop.x}
            y1={drop.y}
            x2={drop.x - 8}
            y2={drop.y + 18}
            className="weather-raindrop"
            style={{ animationDelay: drop.d }}
          />
        ))}
        {/* Street puddle splash ticks */}
        {[160, 390, 620, 890, 1210].map((sx, idx) => (
          <ellipse
            key={sx}
            cx={sx}
            cy={405}
            rx="6"
            ry="2"
            className="weather-splash"
            style={{ animationDelay: `${idx * -0.45}s` }}
          />
        ))}
      </g>
    );
  }

  if (weather === "snow") {
    return (
      <g className="weather-snow-layer" aria-hidden="true">
        {SNOW_FLAKES.map((flake) => (
          <circle
            key={`${flake.x}-${flake.y}`}
            cx={flake.x}
            cy={flake.y}
            r="2.6"
            className="weather-snowflake"
            style={{ animationDelay: flake.d }}
          />
        ))}
      </g>
    );
  }

  return null;
}

export function TechCityscapeDoodle() {
  const env = useLocalEnvironment();
  const { theme, themeMode, setAutoTheme } = useTheme();
  const [hoveredBuilding, setHoveredBuilding] = useState<string | null>(null);

  const visualPhase: DayPhase = theme === "dark" ? "night" : env.dayPhase === "night" ? "afternoon" : env.dayPhase;
  const kiteDuration = env.weather.windKmh > 18 ? "2.4s" : "4.2s";

  return (
    <div className={`cityscape-wrap phase-${visualPhase}`} data-weather={env.weather.condition}>
      <svg
        className="cityscape-svg"
        viewBox="0 0 1440 480"
        role="img"
        aria-label="Real-time interactive tech town of Orbit Finds synced with local time, sky phase, weather, central clock tower, and window-to-window building inhabitants."
      >
        <defs>
          <pattern id="ink-hatch" width="6" height="6" patternTransform="rotate(28)" patternUnits="userSpaceOnUse">
            <line x1="0" y1="0" x2="0" y2="6" stroke="currentColor" strokeWidth="1" />
          </pattern>
          <pattern id="ink-brick" width="12" height="8" patternUnits="userSpaceOnUse">
            <path d="M0 0h12M0 4h12M6 0v4M0 4v4M12 4v4" fill="none" stroke="currentColor" strokeWidth="0.75" />
          </pattern>
          <linearGradient id="evening-horizon-wash" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#f5c6a5" stopOpacity="0.1" />
            <stop offset="65%" stopColor="#f4b388" stopOpacity="0.24" />
            <stop offset="100%" stopColor="#f4b388" stopOpacity="0" />
          </linearGradient>
        </defs>

        <SkyAtmosphere phase={visualPhase} weather={env.weather.condition} />

        {/* ================================================================
            BACK ROW BUILDINGS (DIMMER DISTANT AMBER + DARK SILHOUETTE DEPTH)
           ================================================================ */}

        {/* Back-Left: Domed EDGE / NODE Observatory Building (cupola + arched louver, reduced lights) */}
        <g className="ink">
          <path d="M168 206 c2-38 68-42 74 0" className="city-surface" />
          <path d="M205 170 c-10 10-14 22-14 36 M205 170 c10 10 14 22 14 36" fill="none" strokeWidth="1.1" />
          <line x1="205" y1="158" x2="205" y2="170" strokeWidth="1.6" />
          <polygon points="154,206 248,194 252,374 156,378" className="city-surface" />
          <path d="M174 268v-24a9 11 0 0 1 18 0v24z" className="city-window-dim" />
          <path d="M212 262v-24a9 11 0 0 1 18 0v24z" className="city-surface-muted" />
        </g>

        {/* Back-Left 2: Crooked Multi-Story Server Tower with Spinning Roof Vent + Lived-In Laundry Line */}
        <g className="ink">
          {/* Tiny Rooftop Clothesline stretched between Observatory & Server Tower */}
          <path d="M222 194 Q242 201 262 190" fill="none" className="ink-thin" />
          <g className="alive-laundry" style={{ transformOrigin: "234px 195px" }}>
            <path d="M229 196 h9 l2 4 -2 1 v7 h-9 v-7 l-2-1 z" className="city-surface" />
          </g>
          <g className="alive-laundry" style={{ transformOrigin: "249px 194px", animationDelay: "-1.4s" }}>
            <rect x="245" y="195" width="7" height="10" rx="1" className="city-surface-muted" />
          </g>

          <polygon points="246,154 344,138 348,348 248,354" className="city-surface" />
          <polygon points="344,138 378,154 374,346 348,348" className="city-surface-muted" />
          {/* Rooftop spinning HVAC / server exhaust turbine */}
          <rect x="306" y="132" width="24" height="12" className="city-surface-muted" />
          <circle cx="318" cy="130" r="8" className="city-surface" />
          <g className="alive-spin-slow" style={{ transformOrigin: "318px 130px" }}>
            <line x1="312" y1="130" x2="324" y2="130" strokeWidth="1.3" />
            <line x1="318" y1="124" x2="318" y2="136" strokeWidth="1.3" />
          </g>
          <rect x="264" y="170" width="18" height="18" className="city-surface-muted" />
          <rect x="296" y="166" width="18" height="18" className="city-window-dim" />
          <rect x="264" y="200" width="18" height="18" className="city-surface-muted" />
          <rect x="296" y="196" width="18" height="18" className="city-surface-muted" />
        </g>

        {/* Back-Center-Left: Quiet Dark Repo Tower behind GPU Shop (adds skyline silhouette depth) */}
        <g className="ink">
          <polygon points="418,194 538,180 542,324 418,330" className="city-surface" />
          <polygon points="538,180 562,194 562,324 542,324" className="city-surface-muted" />
          {[444, 476, 508].map((wx) => (
            <path key={wx} d={`M${wx} 234v-20a6 8 0 0 1 12 0v20z`} className="city-surface-muted" />
          ))}
        </g>

        {/* Back-Center-Right: Datacenter Wing flanking central Clock Tower */}
        <g className="ink">
          <polygon points="748,144 824,132 828,350 750,354" className="city-surface" />
          <polygon points="824,132 856,152 852,348 828,350" className="city-surface-muted" />
          <rect x="764" y="160" width="15" height="22" className="city-window-dim" />
          <rect x="792" y="156" width="15" height="22" className="city-surface-muted" />
          <rect x="764" y="198" width="15" height="22" className="city-surface-muted" />
          <rect x="792" y="194" width="15" height="22" className="city-surface-muted" />
        </g>

        {/* Back-Right: Arched Datacenter Building lowered slightly so Clock Tower dominates center */}
        <g className="ink">
          <polygon points="838,136 966,118 964,360 840,364" className="city-surface" />
          <polygon points="966,118 1004,136 1000,358 964,360" className="city-surface-muted" />
          {[862, 898, 932].map((wx, i) => (
            <path key={wx} d={`M${wx} 192v-24a7 10 0 0 1 14 0v24z`} className={i === 2 ? "city-window-dim" : "city-surface-muted"} />
          ))}
        </g>

        {/* ================================================================
            TALLEST CENTRAL LANDMARK — CROOKED UPTIME CLOCK SPIRE (DEAD CENTER!)
           ================================================================ */}
        <g className="ink">
          {/* Weathervane / Telemetry Needle Spire rising to y=8 */}
          <line x1="704" y1="30" x2="704" y2="8" strokeWidth="2.1" />
          <path d="M694 14h20M698 20h12" strokeWidth="1.4" />
          <circle cx="704" cy="7" r="3" className="night-led-coral alive-led-pulse" />
          <circle cx="704" cy="7" r="7" fill="none" className="warm-layer alive-beacon-ring" />
          {/* Striated Bell Dome Cupola */}
          <path d="M652 72 c12-46 92-48 104 0 z" fill="url(#ink-hatch)" />
          {/* Main Tall 3D Clock Tower Shaft */}
          <polygon points="642,72 764,66 760,330 644,332" className="city-surface" />
          <polygon points="764,66 794,82 788,330 760,330" className="city-surface-muted" />
          {/* Ornate Clock Dial (clear of Databases cylinder below!) */}
          <circle cx="703" cy="110" r="26" className="city-clock-lit" strokeWidth="2" />
          <circle cx="703" cy="110" r="21" fill="none" strokeWidth="1.1" className="ink-divider" />
          {/* Tick marks at 12, 3, 6, 9 */}
          <line x1="703" y1="90" x2="703" y2="94" className="ink-divider" strokeWidth="1.4" />
          <line x1="723" y1="110" x2="719" y2="110" className="ink-divider" strokeWidth="1.4" />
          <line x1="703" y1="130" x2="703" y2="126" className="ink-divider" strokeWidth="1.4" />
          <line x1="683" y1="110" x2="687" y2="110" className="ink-divider" strokeWidth="1.4" />
          {/* Real-Time Hour, Minute, and Second Hands synced to Visitor's Local Clock */}
          <line
            x1="703"
            y1="110"
            x2="703"
            y2="97"
            transform={`rotate(${env.clockAngles.hourDeg.toFixed(1)} 703 110)`}
            className="ink-divider"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          <line
            x1="703"
            y1="110"
            x2="703"
            y2="91"
            transform={`rotate(${env.clockAngles.minuteDeg.toFixed(1)} 703 110)`}
            className="ink-divider"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
          <line
            x1="703"
            y1="110"
            x2="703"
            y2="90"
            transform={`rotate(${env.clockAngles.secondDeg.toFixed(1)} 703 110)`}
            stroke="#ff4f38"
            strokeWidth="1.1"
            strokeLinecap="round"
          />
          <circle cx="703" cy="110" r="2.2" className="ink-divider" fill="#161616" />
          {/* Arched Belfry Sound Louvers + Brick Belt */}
          <path d="M674 166v-16a8 8 0 0 1 16 0v16z" className="city-surface-muted" />
          <path d="M716 164v-16a8 8 0 0 1 16 0v16z" className="city-surface-muted" />
          <rect x="644" y="176" width="116" height="32" fill="url(#ink-brick)" />
        </g>

        {/* ================================================================
            FOREGROUND & MID-ROW BUILDINGS DESIGNED AS SERVERS, GPUs, CPUs, DATABASES
           ================================================================ */}

        {/* 1. Far-Left Tall Leaning BLADE SERVER Skyscraper (sparse lit windows + pulsing LEDs + rack silhouette) */}
        <Link
          href="/discover?category=Self-hosted+Software"
          className="city-hotspot"
          onMouseEnter={() => setHoveredBuilding("blade")}
          onMouseLeave={() => setHoveredBuilding(null)}
        >
          <g className="ink">
            <polygon points="34,142 152,114 158,384 48,388" className="city-surface" />
            <polygon points="152,114 198,142 194,382 158,384" className="city-surface-muted" />
            <polygon points="34,142 152,114 198,142 152,127" fill="url(#ink-hatch)" />
            {/* Reduced Blade Server Windows (only 3 lit of 12 for calm balance) */}
            {[156, 206, 256].map((y, rIdx) => (
              <g key={y}>
                <path d={`M56 ${y + 30}v-24a4 5 0 0 1 8 0v24z`} className={rIdx === 0 ? "city-window-lit" : "city-surface-muted"} />
                <path d={`M78 ${y + 27}v-24a4 5 0 0 1 8 0v24z`} className="city-surface-muted" />
                <path d={`M100 ${y + 24}v-24a4 5 0 0 1 8 0v24z`} className={rIdx === 1 ? "city-window-lit" : "city-surface-muted"} />
                <path d={`M122 ${y + 21}v-22a4 5 0 0 1 8 0v22z`} className={rIdx === 2 ? "city-window-lit" : "city-surface-muted"} />
              </g>
            ))}
            {/* Living pulsing rack status LEDs */}
            <circle cx="140" cy="176" r="2.5" className="night-led-amber alive-led-pulse" />
            <circle cx="140" cy="224" r="2.5" className="night-led-coral alive-led-pulse-alt" />
            {/* Lit Server Doorway + Mini Dark Rack Silhouette Inside */}
            <path d="M80 387v-48a22 22 0 0 1 44 0v48z" className="city-window-lit" />
            <rect x="88" y="362" width="10" height="25" className="room-silhouette" />
            <line x1="91" y1="368" x2="95" y2="368" className="warm-layer cartoon-shine" />
            <path d="M114 344a14 16 0 0 1 5 11" fill="none" className="warm-layer cartoon-shine" />
            <line x1="102" y1="317" x2="102" y2="387" className="ink-divider" />
            <polygon points="80,387 124,387 136,401 68,401" stroke="none" className="warm-layer cartoon-door-spill" />
            <text x="98" y="308" textAnchor="middle" className="doodle-label-sm">
              BLADE SERVERS
            </text>
          </g>
        </Link>

        {/* 2. Small CLI Server Kiosk (dark glowing screen + yellow CLI text!) */}
        <Link href="/discover?category=Developer+Tools" className="city-hotspot">
          <g className="ink">
            <polygon points="126,288 212,282 214,394 128,396" className="city-surface" />
            <polygon points="212,282 238,296 236,392 214,394" className="city-surface-muted" />
            <rect x="142" y="300" width="52" height="22" className="night-crt-screen" />
            <text x="168" y="315" textAnchor="middle" className="doodle-label-sm night-crt-text">
              &gt;_ CLI
            </text>
            <polygon points="134,332 206,328 214,344 128,348" fill="url(#ink-hatch)" />
          </g>
        </Link>

        {/* 3. Quirky Corner Building with Spinning GPU RACK Fan Sign (no street people!) */}
        <Link
          href="/discover?category=Artificial+Intelligence"
          className="city-hotspot"
          onMouseEnter={() => setHoveredBuilding("gpu")}
          onMouseLeave={() => setHoveredBuilding(null)}
        >
          <g className="ink">
            {/* Front left windowed Server Annex (all cool dark silhouette to calm left side) */}
            <polygon points="214,264 288,256 292,394 216,396" className="city-surface" />
            <rect x="230" y="284" width="18" height="22" className="city-surface-muted" />
            <rect x="258" y="281" width="18" height="22" className="city-surface-muted" />
            <rect x="216" y="328" width="74" height="20" fill="url(#ink-brick)" />

            {/* GPU Corner Shop */}
            <polygon points="312,248 416,238 422,386 312,390" className="city-surface" />
            <polygon points="288,266 312,248 312,390 290,394" className="city-surface-muted" />
            {/* Crooked GPU Shroud Billboard Sign on Roof with Spinning Fan Blades */}
            <g transform="rotate(-4 364 238)">
              <rect x="304" y="212" width="118" height="44" rx="8" className="city-surface" strokeWidth="2" />
              <circle cx="330" cy="234" r="14" className="city-window-lit" />
              <g className="alive-spin-fan" style={{ transformOrigin: "330px 234px" }}>
                <line x1="330" y1="222" x2="330" y2="246" className="ink-divider" strokeWidth="1.5" />
                <line x1="318" y1="234" x2="342" y2="234" className="ink-divider" strokeWidth="1.5" />
              </g>
              <circle cx="330" cy="234" r="4.5" className="ink-divider" fill="#161616" />
              <text x="380" y="239" textAnchor="middle" className="doodle-script">
                GPU Rack
              </text>
            </g>
            {/* Striped Storefront Awning */}
            <polygon points="312,268 422,258 430,280 304,290" fill="url(#ink-hatch)" />
            {/* Single lit shop window with workstation silhouette + dark right bay + arched door */}
            <rect x="328" y="302" width="26" height="22" className="city-window-lit" />
            <rect x="334" y="311" width="12" height="9" className="room-silhouette" />
            <rect x="368" y="298" width="26" height="22" className="city-surface-muted" />
            {/* Cooling Louver Crate beside shop wall (replaces person with cart) */}
            <rect x="296" y="362" width="22" height="26" rx="2" className="city-surface-muted" />
            <line x1="300" y1="369" x2="314" y2="369" />
            <line x1="300" y1="375" x2="314" y2="375" />
            <line x1="300" y1="381" x2="314" y2="381" />
          </g>
        </Link>

        {/* 4. Wide CPU CORE Hall (cooling louver vents & status rails instead of street crowd!) */}
        <Link
          href="/discover?category=Developer+Tools"
          className="city-hotspot"
          onMouseEnter={() => setHoveredBuilding("cpu")}
          onMouseLeave={() => setHoveredBuilding(null)}
        >
          <g className="ink">
            <polygon points="434,284 612,268 614,386 436,388" className="city-surface" />
            {/* Silicon pins bordering CPU marquee sign */}
            {[456, 478, 500, 522, 544, 566, 588].map((px) => (
              <g key={px}>
                <line x1={px} y1="279" x2={px} y2="288" strokeWidth="1.6" />
                <line x1={px} y1="322" x2={px} y2="331" strokeWidth="1.6" />
              </g>
            ))}
            <polygon points="448,292 598,279 598,324 448,334" className="night-crt-screen" strokeWidth="1.8" />
            <text x="522" y="311" textAnchor="middle" className="doodle-display-sm night-crt-text">
              CPU · CORES
            </text>
            {/* Architectural double ventilation doors & hardware bus bays below sign */}
            <rect x="462" y="346" width="50" height="41" className="city-surface-muted" />
            <line x1="487" y1="346" x2="487" y2="387" />
            {[354, 362, 370].map((ly) => (
              <g key={ly}>
                <line x1="468" y1={ly} x2="481" y2={ly} />
                <line x1="493" y1={ly} x2="506" y2={ly} />
              </g>
            ))}
            <rect x="530" y="352" width="60" height="24" className="city-surface-muted" />
            <circle cx="542" cy="364" r="2.2" className="night-led-amber alive-led-pulse" />
            <circle cx="556" cy="364" r="2.2" className="night-led-coral alive-led-pulse-alt" />
            <line x1="566" y1="364" x2="582" y2="364" />
          </g>
        </Link>

        {/* 5. Iconic Centerpiece — DATABASE Shop nestled cleanly below Central Clock Dial */}
        <Link
          href="/discover?category=Databases"
          className="city-hotspot"
          onMouseEnter={() => setHoveredBuilding("databases")}
          onMouseLeave={() => setHoveredBuilding(null)}
        >
          <g className="ink">
            {/* Stacked Database Cylinder Crown positioned cleanly below Clock Dial (y=154..234) */}
            <ellipse cx="702" cy="158" rx="22" ry="8" className="city-surface" />
            <path d="M680 158 v80 h44 v-80" className="city-surface" />
            <path d="M680 176 c0 5 10 8 22 8 s22-3 22-8 M680 194 c0 5 10 8 22 8 s22-3 22-8" fill="none" />
            <circle cx="714" cy="170" r="2.2" className="night-led-coral alive-led-pulse" />
            {/* Cozy Roof Chimney Pipe + Rising Smoke Curls (lived-in home/cafe touch!) */}
            <rect x="742" y="228" width="9" height="18" className="city-surface-muted" />
            <g className="alive-smoke" fill="none" strokeWidth="1.2">
              <path d="M746 224 c-3-6 4-10 0-16" />
              <path d="M749 214 c3-5-3-9 1-14" />
            </g>
            {/* Curved Banner Ribbon across Roof */}
            <path d="M618 206 Q702 174 790 206 L778 242 Q702 214 630 242 Z" className="city-window-lit" />
            <text x="704" y="219" textAnchor="middle" className="doodle-serif night-chip-label">
              DATABASES
            </text>
            {/* Shop Facade Below */}
            <polygon points="632,254 768,248 772,388 628,390" className="city-surface" />
            <rect x="652" y="272" width="28" height="22" className="city-surface-muted" />
            <rect x="720" y="269" width="28" height="22" className="city-window-lit" />
            {/* Window curtain corner inside lived-in right shop room */}
            <path d="M720 269 h8 c-1 6-4 9-8 10 z M748 269 h-8 c1 6 4 9 8 10 z" className="city-surface-muted" />
            {/* Hanging Open/Closed Swinging Shop Sign + Leaning Bicycle outside DATABASES */}
            <line x1="636" y1="342" x2="652" y2="342" strokeWidth="1.4" />
            <rect x="638" y="344" width="13" height="8" rx="1.5" className="city-surface" />
            <g transform="translate(752, 382)">
              <circle cx="-6" cy="4" r="5" fill="none" strokeWidth="1.3" />
              <circle cx="8" cy="4" r="5" fill="none" strokeWidth="1.3" />
              <path d="M-6 4l6-7h6l2 7M0 -3l-2-4" fill="none" strokeWidth="1.2" />
            </g>
            {/* Lit Shop Doorway with Mini Database Storage Silhouette Inside (no people) */}
            <rect x="668" y="324" width="52" height="64" className="city-window-lit" />
            <rect x="676" y="352" width="12" height="36" className="room-silhouette" />
            <line x1="679" y1="360" x2="685" y2="360" className="warm-layer cartoon-shine" />
            <line x1="679" y1="368" x2="685" y2="368" className="warm-layer cartoon-shine" />
            <path d="M712 332v14" className="warm-layer cartoon-shine" />
            <line x1="694" y1="324" x2="694" y2="388" className="ink-divider" />
            <polygon points="668,388 720,388 734,404 654,404" stroke="none" className="warm-layer cartoon-door-spill" />
            <g className="warm-layer cartoon-rays" aria-hidden="true">
              <line x1="611" y1="210" x2="600" y2="204" />
              <line x1="796" y1="208" x2="807" y2="202" />
            </g>
          </g>
        </Link>

        {/* 6. Tall 3-Arched-Window Building — CLOUD NODES (window boxes, only center arch lit!) */}
        <Link
          href="/discover?category=Cloud+and+Infrastructure"
          className="city-hotspot"
          onMouseEnter={() => setHoveredBuilding("cloud")}
          onMouseLeave={() => setHoveredBuilding(null)}
        >
          <g className="ink">
            <polygon points="812,212 958,196 964,392 814,396" className="city-surface" />
            {[834, 872, 910].map((wx, i) => (
              <g key={wx}>
                <path d={`M${wx} 282v-28a10 12 0 0 1 20 0v28z`} className={i === 1 ? "city-window-lit" : "city-surface-muted"} />
                <line x1={wx + 10} y1="242" x2={wx + 10} y2="282" className={i === 1 ? "ink-divider" : ""} />
                <rect x={wx - 3} y="282" width="26" height="8" fill="url(#ink-hatch)" />
                {/* Little leafy window-box sprouts + shutter details */}
                <path d={`M${wx + 4} 282 c-2-4 2-6 3-1 M${wx + 12} 282 c0-5 4-6 4-1 M${wx + 18} 282 c2-4 4-4 2 0`} fill="none" strokeWidth="1.1" />
                <path d={`M${wx - 2} 286c-3-4 2-6 4-2 M${wx + 22} 286c3-4-2-6-4-2`} fill="none" strokeWidth="1" />
              </g>
            ))}
            <path d="M858 394v-46a26 24 0 0 1 52 0v46z" className="city-surface-muted" />
            {/* Tiny Street Mailbox outside Cloud Nodes */}
            <g transform="translate(948, 386)">
              <line x1="0" y1="0" x2="0" y2="-10" strokeWidth="1.5" />
              <rect x="-5" y="-18" width="10" height="8" rx="3" className="city-surface-muted" />
              <circle cx="5" cy="-15" r="1.4" fill="#ff4f38" stroke="none" />
            </g>
            <text x="884" y="322" textAnchor="middle" className="doodle-label-sm">
              CLOUD NODES
            </text>
          </g>
        </Link>

        {/* 7. Rooftop Bulbed Billboard (lowered slightly below Central Clock Tower!) + Live Kite & Dish */}
        <Link
          href="/verification"
          className="city-hotspot"
          onMouseEnter={() => setHoveredBuilding("verification")}
          onMouseLeave={() => setHoveredBuilding(null)}
        >
          <g className="ink">
            {/* Rack Hub Building below Billboard */}
            <polygon points="968,242 1086,230 1088,378 968,384" className="city-surface" />
            {[262, 294, 326].map((y, r) => (
              <g key={y}>
                <rect x="986" y={y} width="14" height="18" className={r === 0 ? "city-window-lit" : "city-surface-muted"} />
                <rect x="1016" y={y - 2} width="14" height="18" className="city-surface-muted" />
                <rect x="1046" y={y - 4} width="14" height="18" className="city-surface-muted" />
              </g>
            ))}
            {/* Corner Satellite Dish */}
            <path d="M990 220 c6 12 18 16 28 8 l-14-14 z" className="city-surface" />
            <line x1="1004" y1="216" x2="1012" y2="208" />

            {/* Gently Bobbing Kite tied to Cloud Roof */}
            <path d="M852 192 C880 162, 892 142, 926 118" fill="none" strokeDasharray="3 4" />
            <g className="alive-kite" style={{ animationDuration: kiteDuration }}>
              <g transform="translate(928 112) rotate(-14)">
                <polygon points="0,-14 12,0 0,16 -12,0" className="city-surface" />
                <polygon points="0,-14 12,0 0,0" className="city-ink-fill" />
                <polygon points="0,16 -12,0 0,0" className="city-ink-fill" />
                <path d="M0 16 c8 8 14 4 18 11" fill="none" />
              </g>
            </g>

            {/* Rooftop Billboard Frame & Struts (y=86..220 so central Clock Tower spire stands taller!) */}
            <line x1="1012" y1="220" x2="1012" y2="238" strokeWidth="2.4" />
            <line x1="1148" y1="220" x2="1148" y2="254" strokeWidth="2.4" />
            <rect x="966" y="86" width="232" height="134" rx="4" className="city-surface night-marquee-frame" strokeWidth="2.2" />
            <rect x="978" y="98" width="208" height="110" className="city-surface night-marquee-inner" strokeWidth="1.2" />
            {[980, 1002, 1024, 1046, 1068, 1090, 1112, 1134, 1156, 1178].map((bx, i) => (
              <g key={bx}>
                <circle cx={bx} cy="92" r="2.4" className={`night-bulb ${i % 2 === 0 ? "bulb-a" : "bulb-b"}`} />
                <circle cx={bx} cy="214" r="2.4" className={`night-bulb ${i % 2 === 0 ? "bulb-b" : "bulb-a"}`} />
              </g>
            ))}
            {/* Orbit Verification Shield Emblem inside billboard (replaces character) */}
            <path d="M1146 122 l20 7 v15 c0 12-9 20-20 25 c-11-5-20-13-20-25 v-15 z" className="city-shield-fill" />
            <path d="M1138 144 l6 6 12-12" fill="none" stroke="#ff4f38" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
            <text x="1050" y="118" textAnchor="middle" fill="#ff4f38" stroke="none" className="doodle-label-sm">
              • • •
            </text>
            <text x="1050" y="139" textAnchor="middle" className="doodle-board">
              SERVERS, GPUS,
            </text>
            <text x="1050" y="158" textAnchor="middle" className="doodle-board">
              APIS &amp; TOOLS
            </text>
            <text x="1050" y="177" textAnchor="middle" className="doodle-board">
              VERIFIED FIRST
            </text>
            <text x="1050" y="196" textAnchor="middle" fill="#ff4f38" stroke="none" className="doodle-label-sm">
              • • •
            </text>
          </g>
        </Link>

        {/* 8. Rounded Arch Forefront Building — NPU / AI LABS (lit core + pulsing heart + doorway spill) */}
        <Link href="/discover?category=Artificial+Intelligence" className="city-hotspot">
          <g className="ink">
            <path d="M1082 284 a58 50 0 0 1 116 0 v104 h-116 z" className="city-surface" />
            {/* Tiny AI Core Badge at arch apex + gentle comic rays */}
            <circle cx="1140" cy="256" r="10" className="city-window-lit alive-led-pulse" />
            <path d="M1140 249v14M1133 256h14" stroke="#ff4f38" strokeWidth="1.8" />
            <g className="warm-layer cartoon-rays" aria-hidden="true">
              <line x1="1140" y1="238" x2="1140" y2="230" />
              <line x1="1123" y1="244" x2="1117" y2="238" />
              <line x1="1157" y1="244" x2="1163" y2="238" />
            </g>
            <text x="1140" y="294" textAnchor="middle" className="doodle-display-lg">
              AI · NPU
            </text>
            <path d="M1108 388 v-42 a32 24 0 0 1 64 0 v42 z" className="city-window-lit" />
            <path d="M1156 351a22 16 0 0 1 9 11" fill="none" className="warm-layer cartoon-shine" />
            <polygon points="1108,388 1172,388 1184,400 1096,400" stroke="none" className="warm-layer cartoon-door-spill" />
          </g>
        </Link>

        {/* 9. Far-Right Tall Crooked 4-Story MAINFRAME TOWER (dark dominant silhouette, only 2 sparse windows lit + blinking LEDs) */}
        <Link href="/discover?q=infrastructure" className="city-hotspot">
          <g className="ink">
            <polygon points="1200,144 1326,126 1340,384 1212,386" className="city-surface" />
            <polygon points="1326,126 1396,152 1392,384 1340,384" className="city-surface-muted" />
            <polygon points="1202,164 1326,146 1328,168 1202,186" fill="url(#ink-hatch)" />
            {/* Side wall rooftop cooling fan */}
            <circle cx="1364" cy="186" r="10" className="city-surface" />
            <g className="alive-spin-slow" style={{ transformOrigin: "1364px 186px" }}>
              <line x1="1357" y1="186" x2="1371" y2="186" strokeWidth="1.3" />
              <line x1="1364" y1="179" x2="1364" y2="193" strokeWidth="1.3" />
            </g>
            {/* Only 2 of 9 windows lit so skyline ends calm and balanced */}
            {[200, 240, 280].map((y, rIdx) => (
              <g key={y}>
                <rect x="1224" y={y} width="15" height="22" className="city-surface-muted" />
                <rect x="1256" y={y - 3} width="15" height="22" className={rIdx === 1 ? "city-window-lit" : "city-surface-muted"} />
                <rect x="1288" y={y - 6} width="15" height="22" className={rIdx === 0 ? "city-window-lit" : "city-surface-muted"} />
              </g>
            ))}
            <circle cx="1312" cy="196" r="2.2" className="night-led-coral alive-led-pulse" />
            <circle cx="1312" cy="240" r="2.2" className="night-led-amber alive-led-pulse-alt" />
            <rect x="1292" y="324" width="38" height="60" className="city-surface-muted" />
            <line x1="1311" y1="324" x2="1311" y2="384" />
            <text x="1264" y="326" textAnchor="middle" className="doodle-label-sm">
              MAINFRAME
            </text>
          </g>
        </Link>

        {/* ================================================================
            S-CURVING COBBLESTONE STREET + QUIRKY TECH BUGGY & GPU TRUCK
           ================================================================ */}
        <g className="ink">
          <path
            d="M0 374 L215 398 L510 388 L880 390 L1185 376 L1440 388 L1440 416 L1185 404 L880 418 L510 416 L215 426 L0 404 Z"
            className="city-surface"
          />
          <path
            d="M0 389 L215 412 L510 402 L880 404 L1185 390 L1440 402"
            fill="none"
            className="night-circuit-trace"
          />
          {[55, 115, 175, 275, 345, 415, 555, 625, 695, 765, 945, 1025, 1105, 1245, 1320, 1395].map((rx) => (
            <line key={rx} x1={rx} y1="382" x2={rx - 4} y2="414" strokeWidth="1" />
          ))}
          {/* Street Drain Grate (matching Familia Tipo!) */}
          <g transform="translate(296 398)">
            <polygon points="0,0 38,0 44,11 -6,11" className="city-surface-muted" />
            <line x1="6" y1="2" x2="3" y2="9" />
            <line x1="14" y1="2" x2="12" y2="9" />
            <line x1="22" y1="2" x2="21" y2="9" />
            <line x1="30" y1="2" x2="30" y2="9" />
          </g>
        </g>

        {/* 3 Hand-Drawn Sidewalk Streetlamps casting Crisp Cartoon Cones (Visible in Light + Lit in Dark) */}
        <g className="ink streetlamps">
          {[
            { x: 204, y: 392 },
            { x: 600, y: 386 },
            { x: 954, y: 386 },
          ].map(({ x, y }) => (
            <g key={x}>
              <polygon
                points={`${x + 2},${y - 72} ${x + 12},${y - 72} ${x + 32},${y + 8} ${x - 18},${y + 8}`}
                stroke="none"
                className="warm-layer cartoon-lamp-cone"
              />
              <line x1={x} y1={y} x2={x} y2={y - 78} strokeWidth="2.1" />
              <path d={`M${x} ${y - 78} q7-6 12 0`} fill="none" strokeWidth="1.8" />
              <path d={`M${x + 2} ${y - 76} h10 l2 4 h-14 z`} className="city-surface-muted" />
              <circle cx={x + 7} cy={y - 70} r="3.4" className="night-lamp-bulb" />
              <g className="warm-layer cartoon-rays" aria-hidden="true">
                <line x1={x + 15} y1={y - 70} x2={x + 21} y2={y - 71} />
                <line x1={x + 13} y1={y - 63} x2={x + 18} y2={y - 60} />
              </g>
            </g>
          ))}
        </g>

        {/* Minimal Real-Time Characters (Window Handover + Window Watcher + Sidewalk Shift Meeting) + Timed Single-Vehicle Traffic */}
        <CityCharacters dayPhase={visualPhase} weather={env.weather.condition} hoveredBuilding={hoveredBuilding} />

        {/* Street-side Hardware Junction Box & Grass Tufts along bottom (zero street people) */}
        <g className="ink" transform="translate(736 392)">
          <rect x="-8" y="-12" width="16" height="18" rx="2" className="city-surface-muted" />
          <circle cx="-2" cy="-5" r="1.5" className="night-led-amber alive-led-pulse" />
          <circle cx="3" cy="-5" r="1.5" className="night-led-coral alive-led-pulse-alt" />
          <line x1="-4" y1="0" x2="4" y2="0" />
        </g>
        <g className="ink-thin">
          <path d="M35 426q4-6 8 0q4-6 8 0" />
          <path d="M128 438q3-5 7 0q3-5 7 0" />
          <path d="M292 444q4-6 8 0q4-6 8 0" />
          <path d="M476 446q4-6 8 0q4-6 8 0q4-6 8 0" />
          <path d="M742 444q4-6 8 0q4-6 8 0" />
          <path d="M915 446q4-6 8 0q4-6 8 0" />
          <path d="M1118 441q4-6 8 0q4-6 8 0" />
          <path d="M1292 436q4-6 8 0q4-6 8 0" />
          <path d="M1384 422q3-5 7 0q3-5 7 0" />
        </g>

        {/* Live Weather Foreground (Raindrops, Splashes, Snowflakes) */}
        <WeatherForeground weather={env.weather.condition} />
      </svg>

      {/* Subtle Live Timezone & Weather Telemetry Strip */}
      <div className="city-env-strip" aria-live="polite">
        <span className="city-env-item">
          <i className={`city-phase-dot is-${visualPhase}`} />
          {env.mounted ? `${env.formattedTime} · ${env.timeZoneCity}` : "Syncing local clock…"}
        </span>
        <span className="city-env-sep">·</span>
        <span className="city-env-item">
          {env.weather.label}
          {env.weather.temperatureC !== null ? ` · ${env.weather.temperatureC}°C` : ""}
        </span>
        {env.weather.source !== "gps" && (
          <button
            type="button"
            onClick={env.requestExactLocation}
            disabled={env.gpsPending}
            className="city-env-action"
            title="Use exact device location for local weather"
          >
            {env.gpsPending ? "Locating…" : "Pinpoint weather"}
          </button>
        )}
        {themeMode !== "auto" && (
          <button type="button" onClick={setAutoTheme} className="city-env-action" title="Sync Light/Dark automatically with local time">
            Auto sky
          </button>
        )}
      </div>
    </div>
  );
}
