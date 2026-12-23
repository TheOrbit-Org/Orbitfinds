"use client";

import Link from "next/link";

export function TechCityscapeDoodleBright() {
  return (
    <div className="cityscape-wrap">
      <svg
        className="cityscape-svg"
        viewBox="0 0 1440 465"
        role="img"
        aria-label="Hand-drawn storybook tech town of Orbit Finds featuring Blade Server towers, Edge Node dome, GPU Shop, CPU Core hall, Uptime clock spire, Database centerpiece, Cloud Servers, Verification Billboard, AI NPU hub, and Mainframe tower."
      >
        <defs>
          <pattern id="ink-hatch" width="6" height="6" patternTransform="rotate(28)" patternUnits="userSpaceOnUse">
            <line x1="0" y1="0" x2="0" y2="6" stroke="currentColor" strokeWidth="1" />
          </pattern>
          <pattern id="ink-brick" width="12" height="8" patternUnits="userSpaceOnUse">
            <path d="M0 0h12M0 4h12M6 0v4M0 4v4M12 4v4" fill="none" stroke="currentColor" strokeWidth="0.75" />
          </pattern>
        </defs>

        {/* Flat Cartoon Ground Spill Pools & Comic Ray Dashes in Dark Mode (Zero Blur) */}
        <g className="warm-layer" aria-hidden="true">
          <ellipse cx="106" cy="402" rx="92" ry="11" className="cartoon-pool" />
          <ellipse cx="364" cy="399" rx="88" ry="10" className="cartoon-pool" />
          <ellipse cx="524" cy="398" rx="98" ry="11" className="cartoon-pool" />
          <ellipse cx="702" cy="398" rx="92" ry="11" className="cartoon-pool" />
          <ellipse cx="888" cy="400" rx="88" ry="10" className="cartoon-pool" />
          <ellipse cx="1142" cy="396" rx="94" ry="11" className="cartoon-pool" />
          <ellipse cx="1308" cy="396" rx="86" ry="10" className="cartoon-pool" />
        </g>

        {/* ================================================================
            BACK ROW BUILDINGS (CLOCK SPIRE, EDGE NODE DOME, ARCHIVE, VAULT)
           ================================================================ */}

        {/* Back-Left: Domed EDGE / NODE Observatory Building (like cupola dome) */}
        <g className="ink">
          <path d="M168 206 c2-38 68-42 74 0" className="city-surface" />
          <path d="M205 170 c-10 10-14 22-14 36 M205 170 c10 10 14 22 14 36" fill="none" strokeWidth="1.1" />
          <polygon points="154,206 248,194 252,374 156,378" className="city-surface" />
          <path d="M174 268v-24a9 11 0 0 1 18 0v24zM212 262v-24a9 11 0 0 1 18 0v24z" className="city-window-lit" />
        </g>

        {/* Back-Left 2: Crooked Multi-Story Server Tower with Tiny Dev Peeking */}
        <g className="ink">
          <polygon points="246,154 344,138 348,348 248,354" className="city-surface" />
          <polygon points="344,138 378,154 374,346 348,348" className="city-surface-muted" />
          {/* Cute peeking dev on top terrace */}
          <circle cx="318" cy="140" r="6" className="city-surface" />
          <path d="M308 150 c2-6 18-6 20 0" className="city-surface" />
          <rect x="264" y="170" width="18" height="18" className="city-window-lit" />
          <rect x="296" y="166" width="18" height="18" className="city-surface-muted" />
          <rect x="264" y="200" width="18" height="18" className="city-surface-muted" />
          <rect x="296" y="196" width="18" height="18" className="city-window-lit" />
        </g>

        {/* Back-Center-Left: Repo Tower behind GPU Shop */}
        <g className="ink">
          <polygon points="418,194 538,180 542,324 418,330" className="city-surface" />
          <polygon points="538,180 562,194 562,324 542,324" className="city-surface-muted" />
          {[444, 476, 508].map((wx, i) => (
            <path key={wx} d={`M${wx} 234v-20a6 8 0 0 1 12 0v20z`} className={i === 1 ? "city-window-lit" : "city-surface-muted"} />
          ))}
        </g>

        {/* Back-Center: Tall Crooked UPTIME Telemetry Clock Tower (like Familia Tipo Clock Tower!) */}
        <g className="ink">
          {/* Striated Dome Cap */}
          <path d="M582 118 c8-34 52-36 62 0 z" fill="url(#ink-hatch)" />
          <polygon points="576,118 656,114 654,326 578,328" className="city-surface" />
          <circle cx="614" cy="158" r="22" className="city-window-lit" />
          <circle cx="614" cy="158" r="17" fill="none" strokeWidth="1.2" className="ink-divider" />
          <path d="M614 146v12l8 5" className="ink-divider" />
          {/* Cartoon rays around Clock Tower face */}
          <g className="warm-layer cartoon-rays" aria-hidden="true">
            <line x1="614" y1="126" x2="614" y2="118" />
            <line x1="589" y1="136" x2="582" y2="130" />
            <line x1="639" y1="136" x2="646" y2="130" />
          </g>
          <rect x="578" y="196" width="76" height="46" fill="url(#ink-brick)" />
          <rect x="594" y="250" width="16" height="20" className="city-window-lit" />
          <rect x="620" y="248" width="16" height="20" className="city-surface-muted" />
        </g>

        {/* Back-Center-Right: Tall Multi-Window Datacenter Tower behind Databases & Cloud */}
        <g className="ink">
          <polygon points="680,142 786,126 792,350 682,354" className="city-surface" />
          <polygon points="786,126 824,148 820,348 792,350" className="city-surface-muted" />
          {[156, 198].map((y, rIdx) => (
            <g key={y}>
              <rect x="698" y={y} width="16" height="24" className={rIdx === 0 ? "city-window-lit" : "city-surface-muted"} />
              <rect x="726" y={y - 3} width="16" height="24" className="city-window-lit" />
              <rect x="754" y={y - 6} width="16" height="24" className={rIdx === 1 ? "city-window-lit" : "city-surface-muted"} />
            </g>
          ))}
        </g>

        {/* Back-Right: Tall Arched Datacenter Building behind Cloud Servers & Billboard */}
        <g className="ink">
          <polygon points="818,120 960,96 958,360 820,364" className="city-surface" />
          <polygon points="960,96 1002,118 998,358 958,360" className="city-surface-muted" />
          {[850, 892, 932].map((wx, i) => (
            <path key={wx} d={`M${wx} 178v-28a8 12 0 0 1 16 0v28z`} className={i !== 1 ? "city-window-lit" : "city-surface-muted"} />
          ))}
        </g>

        {/* ================================================================
            FOREGROUND & MID-ROW BUILDINGS DESIGNED AS SERVERS, GPUs, CPUs, DATABASES
           ================================================================ */}

        {/* 1. Far-Left Tall Leaning BLADE SERVER Skyscraper (like Left 4-story building) */}
        <Link href="/discover?category=Self-hosted+Software" className="city-hotspot">
          <g className="ink">
            <polygon points="44,180 6,246 8,376 44,292" stroke="none" className="warm-layer cartoon-beam" />
            <polygon points="34,142 152,114 158,384 48,388" className="city-surface" />
            <polygon points="152,114 198,142 194,382 158,384" className="city-surface-muted" />
            <polygon points="34,142 152,114 198,142 152,127" fill="url(#ink-hatch)" />
            {/* Tall vertical blade-server windows across 3 stories */}
            {[156, 206, 256].map((y, rIdx) => (
              <g key={y}>
                <path d={`M56 ${y + 30}v-24a4 5 0 0 1 8 0v24z`} className={rIdx !== 2 ? "city-window-lit" : "city-surface-muted"} />
                <path d={`M78 ${y + 27}v-24a4 5 0 0 1 8 0v24z`} className={rIdx === 1 ? "city-window-lit" : "city-surface-muted"} />
                <path d={`M100 ${y + 24}v-24a4 5 0 0 1 8 0v24z`} className="city-window-lit" />
                <path d={`M122 ${y + 21}v-22a4 5 0 0 1 8 0v22z`} className={rIdx === 0 ? "city-window-lit" : "city-surface-muted"} />
              </g>
            ))}
            {/* Rack LEDs */}
            <circle cx="140" cy="176" r="2.5" className="night-led-amber" />
            <circle cx="140" cy="224" r="2.5" className="night-led-coral" />
            {/* Ornate Server Rack Arched Double Door */}
            <path d="M80 387v-48a22 22 0 0 1 44 0v48z" className="city-window-lit" />
            <path d="M114 344a14 16 0 0 1 5 11" fill="none" className="warm-layer cartoon-shine" />
            <line x1="102" y1="317" x2="102" y2="387" className="ink-divider" />
            {/* Comic light rays outside Blade Server doorway & left wall */}
            <g className="warm-layer cartoon-rays" aria-hidden="true">
              <line x1="25" y1="168" x2="15" y2="161" />
              <line x1="22" y1="196" x2="10" y2="195" />
              <line x1="26" y1="226" x2="14" y2="230" />
              <line x1="69" y1="376" x2="60" y2="381" />
              <line x1="133" y1="376" x2="142" y2="381" />
            </g>
            <text x="98" y="308" textAnchor="middle" className="doodle-label-sm">
              BLADE SERVERS
            </text>
          </g>
        </Link>

        {/* 2. Small CLI Server Kiosk tucked in front-left (like tiny awning shop!) */}
        <Link href="/discover?category=Developer+Tools" className="city-hotspot">
          <g className="ink">
            <polygon points="126,288 212,282 214,394 128,396" className="city-surface" />
            <polygon points="212,282 238,296 236,392 214,394" className="city-surface-muted" />
            <rect x="142" y="300" width="52" height="22" className="city-window-lit" />
            <text x="168" y="315" textAnchor="middle" className="doodle-label-sm night-chip-label">
              &gt;_ CLI
            </text>
            <polygon points="134,332 206,328 214,344 128,348" fill="url(#ink-hatch)" />
          </g>
        </Link>

        {/* 3. Quirky Corner Building with Crooked GPU RACK Awning Sign (exact "Mart" building silhouette!) */}
        <Link href="/discover?category=Artificial+Intelligence" className="city-hotspot">
          <g className="ink">
            <polygon points="312,262 426,252 442,366 420,394 312,394" stroke="none" className="warm-layer cartoon-beam" />
            {/* Front left windowed Server Annex */}
            <polygon points="214,264 288,256 292,394 216,396" className="city-surface" />
            <rect x="230" y="284" width="18" height="22" className="city-window-lit" />
            <rect x="258" y="281" width="18" height="22" className="city-surface-muted" />
            <rect x="216" y="328" width="74" height="20" fill="url(#ink-brick)" />

            {/* GPU Corner Shop */}
            <polygon points="312,248 416,238 422,386 312,390" className="city-surface" />
            <polygon points="288,266 312,248 312,390 290,394" className="city-surface-muted" />
            {/* Crooked Dual-Fan GPU Shroud Billboard Sign on Roof (Mart sign style!) */}
            <g transform="rotate(-4 364 238)">
              <rect x="304" y="212" width="118" height="44" rx="8" className="city-surface" strokeWidth="2" />
              {/* Dual cooling fan ring + bright cartoon fan hub */}
              <circle cx="330" cy="234" r="14" className="city-window-lit" />
              <circle cx="330" cy="234" r="5" className="ink-divider" fill="#161616" />
              <text x="380" y="239" textAnchor="middle" className="doodle-script">
                GPU Rack
              </text>
              {/* Comic dashes around GPU fan sign */}
              <g className="warm-layer cartoon-rays" aria-hidden="true">
                <line x1="330" y1="204" x2="330" y2="195" />
                <line x1="306" y1="210" x2="298" y2="203" />
                <line x1="426" y1="218" x2="435" y2="212" />
                <line x1="429" y1="234" x2="438" y2="234" />
              </g>
            </g>
            {/* Striped Storefront Awning */}
            <polygon points="312,268 422,258 430,280 304,290" fill="url(#ink-hatch)" />
            <rect x="328" y="302" width="26" height="22" className="city-window-lit" />
            <rect x="368" y="298" width="26" height="22" className="city-window-lit" />
            {/* Tiny dev with server cart outside */}
            <circle cx="298" cy="356" r="5" className="city-surface" />
            <path d="M292 362l8 22 6-14" />
            <rect x="308" y="370" width="16" height="14" className="city-window-lit" />
          </g>
        </Link>

        {/* 4. Wide Wide-Front CPU CORE Hall (exact "MUSIC" building silhouette!) */}
        <Link href="/discover?category=Developer+Tools" className="city-hotspot">
          <g className="ink">
            <polygon points="446,324 602,320 622,396 426,396" stroke="none" className="warm-layer cartoon-beam" />
            <polygon points="434,284 612,268 614,386 436,388" className="city-surface" />
            {/* Silicon pins bordering CPU marquee sign */}
            {[456, 478, 500, 522, 544, 566, 588].map((px) => (
              <g key={px}>
                <line x1={px} y1="279" x2={px} y2="288" strokeWidth="1.6" />
                <line x1={px} y1="322" x2={px} y2="331" strokeWidth="1.6" />
              </g>
            ))}
            <polygon points="448,292 598,279 598,324 448,334" className="city-window-lit" />
            <line x1="572" y1="285" x2="588" y2="284" className="warm-layer cartoon-shine" />
            <text x="522" y="311" textAnchor="middle" className="doodle-display-sm night-chip-label">
              CPU · CORES
            </text>
            {/* Comic rays flanking CPU marquee */}
            <g className="warm-layer cartoon-rays" aria-hidden="true">
              <line x1="440" y1="298" x2="429" y2="294" />
              <line x1="439" y1="316" x2="427" y2="318" />
              <line x1="605" y1="292" x2="616" y2="287" />
              <line x1="606" y1="310" x2="617" y2="312" />
            </g>
            {/* Tiny devs lined up under glowing hall sign */}
            {[466, 486, 506, 526, 546].map((x) => (
              <g key={x} transform={`translate(${x}, 362)`}>
                <circle cx="0" cy="0" r="4.5" className="city-surface" />
                <path d="M-5 24c0-11 10-11 10 0Z" className="city-surface" />
              </g>
            ))}
          </g>
        </Link>

        {/* 5. Iconic Centerpiece — DATABASE Building with Giant Cylinder Crown ("The WINERY" silhouette!) */}
        <Link href="/discover?category=Databases" className="city-hotspot">
          <g className="ink">
            <polygon points="630,236 774,236 798,396 604,396" stroke="none" className="warm-layer cartoon-beam" />
            {/* Tall Stacked Database Cylinder rising out of roof like Winery Bottle! */}
            <ellipse cx="702" cy="144" rx="22" ry="8" className="city-surface" />
            <path d="M680 144 v94 h44 v-94" className="city-surface" />
            <path d="M680 166 c0 5 10 8 22 8 s22-3 22-8 M680 186 c0 5 10 8 22 8 s22-3 22-8" fill="none" />
            <circle cx="714" cy="158" r="2.2" className="night-led-coral" />
            {/* Curved Banner Ribbon across Roof */}
            <path d="M618 198 Q702 164 790 198 L778 236 Q702 206 630 236 Z" className="city-window-lit" />
            <text x="704" y="212" textAnchor="middle" className="doodle-serif night-chip-label">
              DATABASES
            </text>
            {/* Shop Facade Below */}
            <polygon points="632,250 768,244 772,388 628,390" className="city-surface" />
            <rect x="652" y="268" width="28" height="22" className="city-window-lit" />
            <rect x="720" y="265" width="28" height="22" className="city-window-lit" />
            <rect x="668" y="324" width="52" height="64" className="city-window-lit" />
            <path d="M712 332v16" className="warm-layer cartoon-shine" />
            <line x1="694" y1="324" x2="694" y2="388" className="ink-divider" />
            {/* Cartoon light dashes around DB banner & doorway */}
            <g className="warm-layer cartoon-rays" aria-hidden="true">
              <line x1="611" y1="202" x2="599" y2="196" />
              <line x1="615" y1="224" x2="603" y2="228" />
              <line x1="796" y1="200" x2="808" y2="194" />
              <line x1="792" y1="222" x2="804" y2="226" />
            </g>
          </g>
        </Link>

        {/* 6. Tall 3-Arched-Window Building with Flower Boxes — CLOUD SERVERS */}
        <Link href="/discover?category=Cloud+and+Infrastructure" className="city-hotspot">
          <g className="ink">
            <polygon points="824,254 952,254 978,396 798,396" stroke="none" className="warm-layer cartoon-beam" />
            <polygon points="812,212 958,196 964,392 814,396" className="city-surface" />
            {[834, 872, 910].map((wx, i) => (
              <g key={wx}>
                <path d={`M${wx} 282v-28a10 12 0 0 1 20 0v28z`} className={i !== 1 ? "city-window-lit" : "city-surface-muted"} />
                <line x1={wx + 10} y1="242" x2={wx + 10} y2="282" className={i !== 1 ? "ink-divider" : ""} />
                <rect x={wx - 3} y="282" width="26" height="8" fill="url(#ink-hatch)" />
              </g>
            ))}
            <path d="M858 394v-46a26 24 0 0 1 52 0v46z" className="city-window-lit" />
            <path d="M896 355a16 14 0 0 1 8 11" fill="none" className="warm-layer cartoon-shine" />
            <text x="884" y="322" textAnchor="middle" className="doodle-label-sm">
              CLOUD NODES
            </text>
          </g>
        </Link>

        {/* 7. Giant Rooftop Bulbed Billboard + Satellite Dish + Kite over Rack Hub */}
        <Link href="/verification" className="city-hotspot">
          <g className="ink">
            <polygon points="972,206 1192,206 1226,396 946,396" stroke="none" className="warm-layer cartoon-beam" />
            {/* Rack Hub Building below Billboard */}
            <polygon points="968,242 1086,230 1088,378 968,384" className="city-surface" />
            {[262, 294, 326].map((y, r) => (
              <g key={y}>
                <rect x="986" y={y} width="14" height="18" className={r === 0 ? "city-window-lit" : "city-surface-muted"} />
                <rect x="1016" y={y - 2} width="14" height="18" className="city-window-lit" />
                <rect x="1046" y={y - 4} width="14" height="18" className={r === 2 ? "city-window-lit" : "city-surface-muted"} />
              </g>
            ))}
            {/* Corner Satellite Dish */}
            <path d="M990 212 c6 12 18 16 28 8 l-14-14 z" className="city-surface" />
            <line x1="1004" y1="208" x2="1012" y2="200" />

            {/* Kite flying cleanly from Cloud Roof up toward Billboard */}
            <path d="M852 192 C880 158, 892 134, 926 108" fill="none" strokeDasharray="3 4" />
            <g transform="translate(928 102) rotate(-14)">
              <polygon points="0,-14 12,0 0,16 -12,0" className="city-surface" />
              <polygon points="0,-14 12,0 0,0" className="city-ink-fill" />
              <polygon points="0,16 -12,0 0,0" className="city-ink-fill" />
              <path d="M0 16 c8 8 14 4 18 11" fill="none" />
            </g>

            {/* Rooftop Billboard Frame & Struts */}
            <line x1="1012" y1="204" x2="1012" y2="236" strokeWidth="2.4" />
            <line x1="1148" y1="204" x2="1148" y2="254" strokeWidth="2.4" />
            <rect x="966" y="66" width="232" height="140" rx="4" className="city-surface night-marquee-frame" strokeWidth="2.2" />
            <rect x="978" y="78" width="208" height="116" className="city-surface night-marquee-inner" strokeWidth="1.2" />
            {/* Comic starburst ray ticks radiating from Billboard Sign */}
            <g className="warm-layer cartoon-rays" aria-hidden="true">
              <line x1="998" y1="54" x2="994" y2="43" />
              <line x1="1052" y1="52" x2="1052" y2="40" />
              <line x1="1108" y1="52" x2="1110" y2="41" />
              <line x1="1164" y1="54" x2="1169" y2="44" />
              <line x1="1206" y1="92" x2="1218" y2="87" />
              <line x1="1208" y1="136" x2="1220" y2="136" />
              <line x1="1206" y1="178" x2="1218" y2="184" />
              <line x1="956" y1="96" x2="945" y2="90" />
              <line x1="955" y1="142" x2="943" y2="142" />
            </g>
            {[980, 1002, 1024, 1046, 1068, 1090, 1112, 1134, 1156, 1178].map((bx, i) => (
              <g key={bx}>
                <circle cx={bx} cy="72" r="2.5" className={`night-bulb ${i % 2 === 0 ? "bulb-a" : "bulb-b"}`} />
                <circle cx={bx} cy="200" r="2.5" className={`night-bulb ${i % 2 === 0 ? "bulb-b" : "bulb-a"}`} />
              </g>
            ))}
            {/* Peeking Character right inside billboard (stays solid ink silhouette, never blurred glow) */}
            <path d="M1138 92 c24-2 34 18 26 42 l-18 8 c-12-8-14-34-8-50 z" className="city-surface-muted" />
            <circle cx="1152" cy="116" r="2.2" className="city-ink-fill" />
            <path d="M1142 128 c4 4 10 4 14 0" fill="none" />
            <path d="M1110 182 l16-10 8 10 -14 10 z" className="city-surface" />
            <text x="1054" y="100" textAnchor="middle" fill="#ff4f38" stroke="none" className="doodle-label-sm">
              • • •
            </text>
            <text x="1054" y="121" textAnchor="middle" className="doodle-board">
              SERVERS, GPUS,
            </text>
            <text x="1054" y="140" textAnchor="middle" className="doodle-board">
              APIS &amp; TOOLS
            </text>
            <text x="1054" y="159" textAnchor="middle" className="doodle-board">
              VERIFIED FIRST
            </text>
            <text x="1054" y="179" textAnchor="middle" fill="#ff4f38" stroke="none" className="doodle-label-sm">
              • • •
            </text>
          </g>
        </Link>

        {/* 8. Rounded Arch Forefront Building — NPU / AI LABS (exact "BAR" dome silhouette!) */}
        <Link href="/discover?category=Artificial+Intelligence" className="city-hotspot">
          <g className="ink">
            <polygon points="1096,294 1184,294 1208,390 1074,390" stroke="none" className="warm-layer cartoon-beam" />
            <path d="M1082 284 a58 50 0 0 1 116 0 v104 h-116 z" className="city-surface" />
            {/* Tiny AI Core Badge at arch apex + comic rays */}
            <circle cx="1140" cy="256" r="10" className="city-window-lit" />
            <path d="M1140 249v14M1133 256h14" stroke="#ff4f38" strokeWidth="1.8" />
            <g className="warm-layer cartoon-rays" aria-hidden="true">
              <line x1="1140" y1="238" x2="1140" y2="229" />
              <line x1="1123" y1="244" x2="1116" y2="237" />
              <line x1="1157" y1="244" x2="1164" y2="237" />
            </g>
            <text x="1140" y="294" textAnchor="middle" className="doodle-display-lg">
              AI · NPU
            </text>
            <path d="M1108 388 v-42 a32 24 0 0 1 64 0 v42 z" className="city-window-lit" />
            <path d="M1156 351a22 16 0 0 1 9 11" fill="none" className="warm-layer cartoon-shine" />
          </g>
        </Link>

        {/* 9. Far-Right Tall Crooked 4-Story MAINFRAME TOWER (exact right skyscraper!) */}
        <Link href="/discover?q=infrastructure" className="city-hotspot">
          <g className="ink">
            <polygon points="1220,200 1344,200 1372,386 1200,386" stroke="none" className="warm-layer cartoon-beam" />
            <polygon points="1200,144 1326,126 1340,384 1212,386" className="city-surface" />
            <polygon points="1326,126 1396,152 1392,384 1340,384" className="city-surface-muted" />
            <polygon points="1202,164 1326,146 1328,168 1202,186" fill="url(#ink-hatch)" />
            {/* 3 Floors of Tall Mainframe Rack Windows */}
            {[200, 240, 280].map((y, rIdx) => (
              <g key={y}>
                <rect x="1224" y={y} width="15" height="22" className={rIdx !== 1 ? "city-window-lit" : "city-surface-muted"} />
                <rect x="1256" y={y - 3} width="15" height="22" className={rIdx === 1 ? "city-window-lit" : "city-surface-muted"} />
                <rect x="1288" y={y - 6} width="15" height="22" className="city-window-lit" />
              </g>
            ))}
            <rect x="1292" y="324" width="38" height="60" className="city-window-lit" />
            <path d="M1323 332v15" className="warm-layer cartoon-shine" />
            <line x1="1311" y1="324" x2="1311" y2="384" className="ink-divider" />
            <g className="warm-layer cartoon-rays" aria-hidden="true">
              <line x1="1404" y1="184" x2="1416" y2="178" />
              <line x1="1405" y1="212" x2="1418" y2="212" />
              <line x1="1404" y1="242" x2="1415" y2="248" />
            </g>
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

        {/* Bulbous Hand-Drawn API Buggy Car (matching Familia Tipo car!) */}
        <g className="ink street-car">
          <polygon points="484,414 562,398 562,424 484,424" stroke="none" className="warm-layer cartoon-beam" />
          <g className="warm-layer cartoon-rays" aria-hidden="true">
            <line x1="554" y1="406" x2="538" y2="401" />
            <line x1="554" y1="414" x2="534" y2="414" />
            <line x1="554" y1="421" x2="539" y2="426" />
          </g>
          <path d="M562 414 c6-24 38-36 74-30 l28 16 h26 c10 2 14 14 10 24 l-136 2 c-8-2-6-8-2-12 z" className="city-surface" />
          <path d="M598 386 l34 2 12 14 h-48 z" className="city-window-lit" />
          <circle cx="592" cy="428" r="8" className="city-surface" />
          <circle cx="672" cy="426" r="8" className="city-surface" />
          <text x="614" y="415" textAnchor="middle" className="doodle-label-sm">
            API
          </text>
        </g>

        {/* Boxy Server/GPU Delivery Van (matching Familia Tipo truck!) */}
        <g className="ink street-truck">
          <polygon points="926,386 984,378 984,408 926,408" stroke="none" className="warm-layer cartoon-beam" />
          <g className="warm-layer cartoon-rays" aria-hidden="true">
            <line x1="974" y1="386" x2="958" y2="380" />
            <line x1="974" y1="395" x2="954" y2="395" />
            <line x1="974" y1="404" x2="958" y2="409" />
          </g>
          <path d="M982 398 c6-24 22-46 58-48 l22 4 v50 l-78 4 z" className="city-surface" />
          <polygon points="1062,336 1192,312 1218,324 1194,398 1062,404" className="city-surface" />
          <polygon points="1062,336 1192,312 1218,324 1084,348" className="city-surface-muted" />
          <rect x="1084" y="352" width="76" height="26" rx="3" className="city-window-lit" />
          <circle cx="1018" cy="408" r="9" className="city-surface" />
          <circle cx="1152" cy="402" r="9" className="city-surface" />
          <text x="1122" y="369" textAnchor="middle" className="doodle-label-sm night-chip-label">
            GPU · DB
          </text>
        </g>

        {/* Tiny Strolling Dev & Grass Tufts along bottom */}
        <g className="ink" transform="translate(718 394)">
          <rect x="-5" y="-12" width="10" height="5" className="city-ink-fill" />
          <circle cx="0" cy="-4" r="4" className="city-surface" />
          <path d="M-4 0l4 18 5-18" />
          <path d="M0 18l-4 12M2 18l5 12" />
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
      </svg>
    </div>
  );
}
