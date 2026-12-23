"use client";

import { useEffect, useRef } from "react";
import type { DayPhase, WeatherCondition } from "@/lib/environment";

interface CityCharactersProps {
  dayPhase: DayPhase;
  weather: WeatherCondition;
  hoveredBuilding: string | null;
}

const ROAD_POINTS: Array<[number, number]> = [
  [-260, 386],
  [0, 389],
  [215, 412],
  [510, 402],
  [880, 404],
  [1185, 390],
  [1440, 402],
  [1700, 405],
];

function getRoadYAndAngle(x: number): { y: number; angleDeg: number } {
  for (let i = 0; i < ROAD_POINTS.length - 1; i++) {
    const [x0, y0] = ROAD_POINTS[i];
    const [x1, y1] = ROAD_POINTS[i + 1];
    if (x <= x1) {
      const dx = x1 - x0;
      const dy = y1 - y0;
      const t = (x - x0) / dx;
      const y = y0 + t * dy;
      const rawDeg = (Math.atan2(dy, dx) * 180) / Math.PI;
      const angleDeg = Math.max(-5, Math.min(5, rawDeg));
      return { y, angleDeg };
    }
  }
  return { y: 402, angleDeg: 0 };
}

function getSidewalkY(x: number): number {
  if (x <= 215) {
    const t = Math.max(0, (x - 102) / (215 - 102));
    return 396 + t * (412 - 396);
  }
  if (x <= 510) {
    const t = (x - 215) / (510 - 215);
    return 412 + t * (402 - 412);
  }
  const t = Math.min(1, (x - 510) / (694 - 510));
  return 402 + t * (404 - 402);
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * clamp01(t);
}

function easeInOut(t: number): number {
  const c = clamp01(t);
  return c < 0.5 ? 2 * c * c : 1 - Math.pow(-2 * c + 2, 2) / 2;
}

export function CityCharacters({ dayPhase, weather, hoveredBuilding }: CityCharactersProps) {
  const rootRef = useRef<SVGGElement>(null);

  // Window handover pair refs (Cloud Nodes x=920 <-> Rack Hub x=993)
  const senderRef = useRef<SVGGElement>(null);
  const senderArmRef = useRef<SVGLineElement>(null);
  const receiverRef = useRef<SVGGElement>(null);
  const receiverArmRef = useRef<SVGLineElement>(null);
  const parcelRef = useRef<SVGGElement>(null);
  const handoffAckRef = useRef<SVGGElement>(null);

  // Databases upper window lookout refs (x=666, y=294)
  const watcherRef = useRef<SVGGElement>(null);
  const watcherHeadRef = useRef<SVGGElement>(null);
  const watcherEyesRef = useRef<SVGGElement>(null);
  const mugSteamRef = useRef<SVGGElement>(null);

  // Street Courier A (Blade Servers x=102 <-> DATABASES x=694)
  const courierRef = useRef<SVGGElement>(null);
  const courierBodyRef = useRef<SVGGElement>(null);
  const courierHeadRef = useRef<SVGGElement>(null);
  const legLRef = useRef<SVGLineElement>(null);
  const legRRef = useRef<SVGLineElement>(null);
  const armLRef = useRef<SVGLineElement>(null);
  const armRRef = useRef<SVGGElement>(null);
  const courierBubbleRef = useRef<SVGGElement>(null);

  // Relief Worker B (DATABASES x=694 -> meets A at CPU hall -> Blade Servers x=102)
  const peerRef = useRef<SVGGElement>(null);
  const peerBodyRef = useRef<SVGGElement>(null);
  const peerHeadRef = useRef<SVGGElement>(null);
  const peerLegLRef = useRef<SVGLineElement>(null);
  const peerLegRRef = useRef<SVGLineElement>(null);
  const peerArmLRef = useRef<SVGLineElement>(null);
  const peerArmRRef = useRef<SVGLineElement>(null);
  const meetBubbleRef = useRef<SVGGElement>(null);

  // Resident C (independent lifestyle walker strolling across Cloud Nodes / Databases / CPU Hall)
  const citizenRef = useRef<SVGGElement>(null);
  const citizenBodyRef = useRef<SVGGElement>(null);
  const citizenHeadRef = useRef<SVGGElement>(null);
  const citizenLegLRef = useRef<SVGLineElement>(null);
  const citizenLegRRef = useRef<SVGLineElement>(null);
  const citizenArmLRef = useRef<SVGLineElement>(null);
  const citizenArmRRef = useRef<SVGGElement>(null);
  const citizenBubbleRef = useRef<SVGGElement>(null);

  // Timed single-vehicle road traffic (NEVER 24/7, strictly 1 vehicle at a time)
  const apiCarRef = useRef<SVGGElement>(null);
  const apiWheelLRef = useRef<SVGGElement>(null);
  const apiWheelRRef = useRef<SVGGElement>(null);
  const gpuTruckRef = useRef<SVGGElement>(null);
  const truckWheelLRef = useRef<SVGGElement>(null);
  const truckWheelRRef = useRef<SVGGElement>(null);

  const envRef = useRef({ dayPhase, weather, hoveredBuilding });
  envRef.current = { dayPhase, weather, hoveredBuilding };

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reducedMotion) return;

    let visible = true;
    const observer = new IntersectionObserver(
      (entries) => {
        visible = entries[0]?.isIntersecting ?? true;
      },
      { threshold: 0.05 },
    );
    observer.observe(root);

    let rafId = 0;
    const start = performance.now();

    const frame = (now: number) => {
      rafId = window.requestAnimationFrame(frame);
      if (!visible) return;

      const t = (now - start) / 1000;
      const { dayPhase: phase, weather: wx, hoveredBuilding: hovered } = envRef.current;
      const isRainy = wx === "rain" || wx === "storm";
      const isNight = phase === "night";
      const isMorningOrAfternoon = phase === "morning" || phase === "afternoon";

      // ------------------------------------------------------------------
      // 1. WINDOW-TO-WINDOW HANDOVER LIFECYCLE (physically steps inside wall clip, zero opacity fade!)
      // ------------------------------------------------------------------
      const handoffPeriod = isNight ? 26 : isRainy ? 14 : 18;
      const ht = (t % handoffPeriod) / handoffPeriod;

      // Sender walks sideways from indoor room x=901 -> window edge x=925 -> back inside x=901
      let sStep = 0;
      let sArmDeg = 12;
      if (ht >= 0.1 && ht < 0.26) {
        sStep = easeInOut((ht - 0.1) / 0.16);
        sArmDeg = lerp(12, -48 + Math.sin(t * 9) * 14, sStep);
      } else if (ht >= 0.26 && ht < 0.62) {
        sStep = 1;
        sArmDeg = -42;
      } else if (ht >= 0.62 && ht < 0.78) {
        sStep = 1 - easeInOut((ht - 0.62) / 0.16);
        sArmDeg = lerp(12, -42, sStep);
      }
      if (hovered === "cloud" || hovered === "verification") {
        sStep = Math.max(sStep, 0.9);
        sArmDeg = -56 + Math.sin(t * 10) * 14;
      }
      if (senderRef.current) {
        const sx = lerp(900, 924, sStep);
        const sy = 282 - sStep * 1.2;
        senderRef.current.setAttribute("transform", `translate(${sx.toFixed(1)}, ${sy.toFixed(1)}) rotate(${(sStep * 8).toFixed(1)})`);
      }
      if (senderArmRef.current) {
        senderArmRef.current.setAttribute("transform", `rotate(${sArmDeg.toFixed(1)} 2 -11)`);
      }

      // Receiver steps horizontally from indoor wall x=1010 -> window edge x=990 -> back inside x=1010
      let rStep = 0;
      let rArmDeg = -10;
      if (ht >= 0.18 && ht < 0.34) {
        rStep = easeInOut((ht - 0.18) / 0.16);
        rArmDeg = lerp(-10, 48, rStep);
      } else if (ht >= 0.34 && ht < 0.68) {
        rStep = 1;
        rArmDeg = ht > 0.56 ? 20 + Math.sin(t * 12) * 10 : 48;
      } else if (ht >= 0.68 && ht < 0.84) {
        rStep = 1 - easeInOut((ht - 0.68) / 0.16);
        rArmDeg = lerp(-10, 20, rStep);
      }
      if (hovered === "cloud" || hovered === "verification") {
        rStep = Math.max(rStep, 0.9);
      }
      if (receiverRef.current) {
        const rx = lerp(1010, 989, rStep);
        const ry = 280 - rStep * 1.2;
        receiverRef.current.setAttribute("transform", `translate(${rx.toFixed(1)}, ${ry.toFixed(1)}) rotate(${(-rStep * 8).toFixed(1)})`);
      }
      if (receiverArmRef.current) {
        receiverArmRef.current.setAttribute("transform", `rotate(${rArmDeg.toFixed(1)} -2 -11)`);
      }

      if (parcelRef.current) {
        if (ht >= 0.28 && ht <= 0.65) {
          const passT = easeInOut((ht - 0.34) / 0.26);
          const px = lerp(930, 984, passT);
          const sag = Math.sin(passT * Math.PI) * 7.5;
          const py = lerp(266, 267, passT) + sag;
          parcelRef.current.setAttribute("transform", `translate(${px.toFixed(1)}, ${py.toFixed(1)})`);
          parcelRef.current.style.opacity = "1";
        } else {
          parcelRef.current.style.opacity = "0";
        }
      }
      if (handoffAckRef.current) {
        handoffAckRef.current.style.opacity = ht >= 0.59 && ht <= 0.72 ? "1" : "0";
      }

      // ------------------------------------------------------------------
      // 2. DATABASES UPPER WINDOW WATCHER (steps sideways inside room wall x=640 <-> 666)
      // ------------------------------------------------------------------
      const wt = (t % 16) / 16;
      let wStep = 0;
      if (wt >= 0.12 && wt < 0.26) wStep = easeInOut((wt - 0.12) / 0.14);
      else if (wt >= 0.26 && wt < 0.72) wStep = 1;
      else if (wt >= 0.72 && wt < 0.86) wStep = 1 - easeInOut((wt - 0.72) / 0.14);
      if (hovered === "databases") wStep = 1;

      if (watcherRef.current) {
        const wxPos = lerp(642, 666, wStep);
        watcherRef.current.setAttribute("transform", `translate(${wxPos.toFixed(1)}, 294)`);
      }
      if (watcherHeadRef.current) {
        const scanDeg = hovered === "databases" ? -8 : Math.sin(t * 1.1) * 11;
        watcherHeadRef.current.setAttribute("transform", `rotate(${scanDeg.toFixed(1)} 0 -13)`);
      }
      if (watcherEyesRef.current) {
        const blinking = (t % 4.3) > 4.12;
        watcherEyesRef.current.setAttribute("transform", `scale(1, ${blinking ? "0.18" : "1"})`);
      }
      if (mugSteamRef.current) {
        const showSteam = (phase === "morning" || isNight || isRainy || wx === "snow") && wStep > 0.7;
        mugSteamRef.current.style.opacity = showSteam ? (0.45 + Math.sin(t * 3) * 0.25).toFixed(2) : "0";
      }

      // ------------------------------------------------------------------
      // 3. STREET POPULATION SHIFT & MEETING LIFECYCLE (physically enters/exits doors at x=102 & x=694!)
      // ------------------------------------------------------------------
      const shiftPeriod = isNight ? 32 : 28;
      const st = (t % shiftPeriod) / shiftPeriod;
      const stepFreq = isRainy ? 12 : 8.5;

      // Courier A (steps out behind Blade Servers door x=88 -> 102 -> meets Worker B at 472 -> walks behind DATABASES door 694 -> 708)
      let ax = 88;
      let aDir = 1;
      let aWalking = 0;

      if (isNight) {
        // Night Shift Watchman: strolls calmly under streetlamps and steps back inside Blade Servers
        if (st >= 0.08 && st < 0.34) {
          ax = lerp(88, 430, easeInOut((st - 0.08) / 0.26));
          aWalking = 1;
        } else if (st >= 0.34 && st < 0.46) {
          ax = 430;
          aWalking = 0;
        } else if (st >= 0.46 && st < 0.72) {
          ax = lerp(430, 88, easeInOut((st - 0.46) / 0.26));
          aDir = -1;
          aWalking = 1;
        } else {
          ax = 88;
        }
      } else {
        if (st >= 0.06 && st < 0.38) {
          ax = lerp(88, 470, easeInOut((st - 0.06) / 0.32));
          aWalking = 1;
        } else if (st >= 0.38 && st < 0.56) {
          // Meeting pause facing right toward Worker B
          ax = 470;
          aWalking = 0;
        } else if (st >= 0.56 && st < 0.86) {
          ax = lerp(470, 708, easeInOut((st - 0.56) / 0.3));
          aWalking = 1;
        } else {
          ax = st < 0.06 ? 88 : 708;
        }
      }

      // Relief Worker B (active Morning/Afternoon/Evening shift change: exits DATABASES door x=708 -> meets Courier A at x=496 -> enters Blade Servers x=88)
      let bx = 708;
      const bDir = -1;
      let bWalking = 0;
      const peerActive = !isNight;

      if (peerActive) {
        if (st >= 0.14 && st < 0.38) {
          bx = lerp(708, 496, easeInOut((st - 0.14) / 0.24));
          bWalking = 1;
        } else if (st >= 0.38 && st < 0.56) {
          bx = 496;
          bWalking = 0;
        } else if (st >= 0.56 && st < 0.9) {
          bx = lerp(496, 88, easeInOut((st - 0.56) / 0.34));
          bWalking = 1;
        } else {
          bx = st < 0.14 ? 708 : 88;
        }
      }

      const meetingNow = peerActive && st >= 0.39 && st <= 0.55;
      const pausedForHover = hovered === "cpu" || hovered === "gpu" || hovered === "blade" || hovered === "databases";
      if (pausedForHover && ax > 106 && ax < 690) aWalking = 0;

      const ay = getSidewalkY(clamp01((ax - 102) / 592) * 592 + 102);
      const aStride = aWalking > 0 ? Math.sin(t * stepFreq) : 0;
      const aBob = aWalking > 0 ? Math.abs(aStride) * 1.6 : Math.sin(t * 2.2) * 0.25;

      if (courierRef.current) {
        courierRef.current.setAttribute("transform", `translate(${ax.toFixed(1)}, ${(ay - aBob).toFixed(1)}) scale(${aDir}, 1)`);
      }
      if (courierBodyRef.current) {
        courierBodyRef.current.setAttribute("transform", `rotate(${aWalking > 0 ? (isRainy ? 7 : 3.5) : 0})`);
      }
      if (courierHeadRef.current) {
        const look = meetingNow ? -5 + Math.sin(t * 4) * 5 : pausedForHover ? -14 : 0;
        courierHeadRef.current.setAttribute("transform", `rotate(${look.toFixed(1)} 0 -17)`);
      }
      if (legLRef.current && legRRef.current) {
        const deg = aStride * 26;
        legLRef.current.setAttribute("transform", `rotate(${deg.toFixed(1)} 0 -9)`);
        legRRef.current.setAttribute("transform", `rotate(${(-deg).toFixed(1)} 0 -9)`);
      }
      if (armLRef.current && armRRef.current) {
        const wave = meetingNow || pausedForHover ? -115 + Math.sin(t * 10) * 18 : aStride * 22;
        armLRef.current.setAttribute("transform", `rotate(${(-wave).toFixed(1)} 0 -15)`);
        armRRef.current.setAttribute("transform", `rotate(${(isRainy ? -35 : aStride * 16).toFixed(1)} 0 -15)`);
      }
      if (courierBubbleRef.current) {
        courierBubbleRef.current.style.opacity = pausedForHover && !meetingNow && ax > 110 && ax < 685 ? "1" : "0";
      }

      // Worker B transforms
      const by = getSidewalkY(clamp01((bx - 102) / 592) * 592 + 102);
      const bStride = bWalking > 0 ? Math.sin(t * stepFreq + 1.2) : 0;
      const bBob = bWalking > 0 ? Math.abs(bStride) * 1.6 : Math.sin(t * 2.1) * 0.25;
      if (peerRef.current) {
        peerRef.current.setAttribute("transform", `translate(${bx.toFixed(1)}, ${(by - bBob).toFixed(1)}) scale(${bDir}, 1)`);
      }
      if (peerBodyRef.current) {
        peerBodyRef.current.setAttribute("transform", `rotate(${bWalking > 0 ? 3.5 : 0})`);
      }
      if (peerHeadRef.current) {
        peerHeadRef.current.setAttribute("transform", `rotate(${(meetingNow ? -5 + Math.cos(t * 4) * 5 : 0).toFixed(1)} 0 -17)`);
      }
      if (peerLegLRef.current && peerLegRRef.current) {
        const deg = bStride * 25;
        peerLegLRef.current.setAttribute("transform", `rotate(${deg.toFixed(1)} 0 -9)`);
        peerLegRRef.current.setAttribute("transform", `rotate(${(-deg).toFixed(1)} 0 -9)`);
      }
      if (peerArmLRef.current && peerArmRRef.current) {
        const wave = meetingNow ? -105 + Math.cos(t * 10) * 16 : bStride * 20;
        peerArmLRef.current.setAttribute("transform", `rotate(${(-wave).toFixed(1)} 0 -15)`);
        peerArmRRef.current.setAttribute("transform", `rotate(${(bStride * 18).toFixed(1)} 0 -15)`);
      }
      if (meetBubbleRef.current) {
        meetBubbleRef.current.style.opacity = meetingNow ? "1" : "0";
      }

      // ------------------------------------------------------------------
      // 3B. RESIDENT C (autonomous lifestyle walker: pauses, checks weather, reacts to time)
      // ------------------------------------------------------------------
      const citPeriod = isNight ? 36 : isRainy ? 22 : 30;
      const ct = (t % citPeriod) / citPeriod;
      let cx = 694;
      let cDir = -1;
      let cWalking = 0;
      let cThinking = false;
      if (ct >= 0.05 && ct < 0.36) {
        cx = lerp(694, 310, easeInOut((ct - 0.05) / 0.31));
        cDir = -1;
        cWalking = 1;
      } else if (ct >= 0.36 && ct < 0.49) {
        cx = 310;
        cDir = -1;
        cWalking = 0;
        cThinking = true;
      } else if (ct >= 0.49 && ct < 0.82) {
        cx = lerp(310, 694, easeInOut((ct - 0.49) / 0.33));
        cDir = 1;
        cWalking = 1;
      } else {
        cx = 694;
        cDir = 1;
        cWalking = 0;
        cThinking = isRainy || phase === "morning";
      }
      const cy = getSidewalkY(clamp01((cx - 102) / 592) * 592 + 102) + 2;
      const cStride = cWalking > 0 ? Math.sin(t * (isRainy ? 12.5 : 7.8) + 2.1) : 0;
      const cBob = cWalking > 0 ? Math.abs(cStride) * 1.5 : Math.sin(t * 1.9) * 0.2;
      if (citizenRef.current) {
        citizenRef.current.setAttribute("transform", `translate(${cx.toFixed(1)}, ${(cy - cBob).toFixed(1)}) scale(${cDir}, 1)`);
      }
      if (citizenBodyRef.current) {
        citizenBodyRef.current.setAttribute("transform", `rotate(${cWalking > 0 ? (isRainy ? 8 : 3) : 0})`);
      }
      if (citizenHeadRef.current) {
        citizenHeadRef.current.setAttribute("transform", `rotate(${(cThinking ? Math.sin(t * 2.5) * 8 : 0).toFixed(1)} 0 -17)`);
      }
      if (citizenLegLRef.current && citizenLegRRef.current) {
        const deg = cStride * 24;
        citizenLegLRef.current.setAttribute("transform", `rotate(${deg.toFixed(1)} 0 -9)`);
        citizenLegRRef.current.setAttribute("transform", `rotate(${(-deg).toFixed(1)} 0 -9)`);
      }
      if (citizenArmLRef.current && citizenArmRRef.current) {
        citizenArmLRef.current.setAttribute("transform", `rotate(${(cStride * 20).toFixed(1)} 0 -15)`);
        citizenArmRRef.current.setAttribute("transform", `rotate(${(isRainy ? -32 : cStride * 14).toFixed(1)} 0 -15)`);
      }
      if (citizenBubbleRef.current) {
        const showCitBubble = cThinking || (isRainy && cWalking > 0 && Math.sin(t * 0.9) > 0.35);
        citizenBubbleRef.current.style.opacity = showCitBubble ? "1" : "0";
        citizenBubbleRef.current.setAttribute("transform", `translate(0, -35) scale(${cDir}, 1)`);
      }

      // ------------------------------------------------------------------
      // 4. TIMED SINGLE-VEHICLE TRAFFIC (NEVER 24/7, STRICTLY 1 VEHICLE AT A TIME, NOSE-FIRST ON ROAD)
      // ------------------------------------------------------------------
      // 52s cycle: 0..14s open street | 14..26s API buggy drives forward (LEFT -> RIGHT) | 26..39s open street | 39..52s GPU truck (daytime)
      const trafficPeriod = isNight ? 56 : 52;
      const vt = (t % trafficPeriod) / trafficPeriod;

      let apiX = -260;
      if (vt >= 0.27 && vt <= 0.5) {
        const driveT = (vt - 0.27) / 0.23;
        apiX = lerp(-210, 1540, driveT);
      }
      if (apiCarRef.current) {
        const { y: apiY, angleDeg } = getRoadYAndAngle(apiX);
        // Car drawn facing RIGHT (+x hood/windshield); drives left -> right nose-first tilted to road tangent
        apiCarRef.current.setAttribute(
          "transform",
          `translate(${apiX.toFixed(1)}, ${(apiY - 12).toFixed(1)}) rotate(${angleDeg.toFixed(2)})`,
        );
      }
      if (apiWheelLRef.current && apiWheelRRef.current) {
        const wheelRot = apiX * 2.8;
        apiWheelLRef.current.setAttribute("transform", `rotate(${wheelRot.toFixed(1)} -32 14)`);
        apiWheelRRef.current.setAttribute("transform", `rotate(${wheelRot.toFixed(1)} 48 12)`);
      }

      let truckX = 1740;
      if (!isNight && vt >= 0.75 && vt <= 0.98) {
        const truckPhase = (vt - 0.75) / 0.23;
        if (truckPhase < 0.45) {
          truckX = lerp(1560, 560, easeInOut(truckPhase / 0.45));
        } else if (truckPhase < 0.56) {
          truckX = 560;
        } else {
          truckX = lerp(560, -260, easeInOut((truckPhase - 0.56) / 0.44));
        }
      }
      if (gpuTruckRef.current) {
        const { y: truckY, angleDeg } = getRoadYAndAngle(truckX);
        gpuTruckRef.current.setAttribute(
          "transform",
          `translate(${truckX.toFixed(1)}, ${(truckY + 2).toFixed(1)}) rotate(${angleDeg.toFixed(2)})`,
        );
      }
      if (truckWheelLRef.current && truckWheelRRef.current) {
        const truckRot = -(truckX * 2.4);
        truckWheelLRef.current.setAttribute("transform", `rotate(${truckRot.toFixed(1)} -50 2)`);
        truckWheelRRef.current.setAttribute("transform", `rotate(${truckRot.toFixed(1)} 84 -4)`);
      }

      // Unused var guard for population awareness
      void isMorningOrAfternoon;
    };

    rafId = window.requestAnimationFrame(frame);
    return () => {
      window.cancelAnimationFrame(rafId);
      observer.disconnect();
    };
  }, []);

  const hasUmbrella = weather === "rain" || weather === "storm";
  const hasLantern = dayPhase === "night";

  const meetLabel =
    hasUmbrella
      ? "Stay dry!"
      : weather === "snow"
        ? "So cold!"
        : dayPhase === "morning"
          ? "Coffee?"
          : dayPhase === "afternoon"
            ? "Shipped!"
            : dayPhase === "evening"
              ? "Nice sky!"
              : "Late fix";

  const citizenLabel =
    hasUmbrella
      ? "Rain!"
      : weather === "snow"
        ? "Snow!"
        : dayPhase === "morning"
          ? "Morning!"
          : dayPhase === "afternoon"
            ? "Coding"
            : dayPhase === "evening"
              ? "Stroll"
              : "Night";

  return (
    <g ref={rootRef} className="city-inhabitants">
      <defs>
        {/* Interior clips so window dwellers step sideways behind solid brick frames cleanly */}
        <clipPath id="clip-cloud-win">
          <rect x="909" y="246" width="32" height="37" />
        </clipPath>
        <clipPath id="clip-rack-win">
          <rect x="976" y="248" width="25" height="33" />
        </clipPath>
        <clipPath id="clip-db-win">
          <rect x="652" y="272" width="28" height="22" />
        </clipPath>
        {/* Outdoor Sidewalk Clip bounded right at Blade Servers door mullion (x=102) & DATABASES mullion (x=694) so walkers literally step INSIDE doorways! */}
        <clipPath id="clip-outdoor-sidewalk">
          <rect x="102" y="320" width="592" height="120" />
        </clipPath>
        {/* Road clip at SVG edges so arriving/departing single vehicles enter & leave cleanly */}
        <clipPath id="clip-street-bounds">
          <rect x="0" y="0" width="1440" height="480" />
        </clipPath>
      </defs>

      {/* Window-to-Window Pulley Wire */}
      <path d="M930 266 Q958 275 986 268" fill="none" className="ink-thin" strokeDasharray="2 3" />

      {/* 1A. Cloud Nodes Window Character */}
      <g clipPath="url(#clip-cloud-win)">
        <g ref={senderRef} className="ink" transform="translate(900, 282)">
          <rect x="-4" y="-12" width="8" height="12" rx="2" className="city-surface" />
          <circle cx="0" cy="-16.5" r="4" className="city-surface" />
          <line ref={senderArmRef} x1="2" y1="-11" x2="9" y2="-11" strokeWidth="1.6" strokeLinecap="round" />
        </g>
      </g>

      {/* 1B. Rack Hub Window Character */}
      <g clipPath="url(#clip-rack-win)">
        <g ref={receiverRef} className="ink" transform="translate(1010, 280)">
          <rect x="-4" y="-12" width="8" height="12" rx="2" className="city-surface" />
          <circle cx="0" cy="-16.5" r="4" className="city-surface" />
          <line ref={receiverArmRef} x1="-2" y1="-11" x2="-9" y2="-11" strokeWidth="1.6" strokeLinecap="round" />
        </g>
      </g>

      {/* Sliding Data Parcel */}
      <g ref={parcelRef} style={{ opacity: 0 }}>
        <rect x="-4.5" y="-4" width="9" height="7" rx="1.5" fill="#ff4f38" stroke="#161616" strokeWidth="1.1" />
        <line x1="-2" y1="-1" x2="2" y2="-1" stroke="#ffffff" strokeWidth="1" />
      </g>

      {/* Delivery Checkmark */}
      <g ref={handoffAckRef} transform="translate(994, 245)" style={{ opacity: 0 }}>
        <circle cx="0" cy="0" r="6" className="city-surface" stroke="#161616" strokeWidth="1.2" />
        <path d="M-2.5 0l1.8 2 3.2-3.5" fill="none" stroke="#ff4f38" strokeWidth="1.5" strokeLinecap="round" />
      </g>

      {/* 2. Databases Upper-Window Lookout */}
      <g clipPath="url(#clip-db-win)">
        <g ref={watcherRef} className="ink" transform="translate(642, 294)">
          <rect x="-5" y="-10" width="10" height="12" rx="2" className="city-surface" />
          <g ref={watcherHeadRef}>
            <circle cx="0" cy="-15" r="4.2" className="city-surface" />
            <g ref={watcherEyesRef} style={{ transformOrigin: "0px -15px" }}>
              <circle cx="-1.5" cy="-15.2" r="0.8" className="char-eye" />
              <circle cx="1.5" cy="-15.2" r="0.8" className="char-eye" />
            </g>
          </g>
          <rect x="4" y="-6" width="4" height="4.5" rx="0.8" className="city-surface-muted" />
          <g ref={mugSteamRef} style={{ opacity: 0 }}>
            <path d="M5.5 -8c-1.5-2 1.5-3 0-5" fill="none" strokeWidth="1" />
          </g>
        </g>
      </g>

      {/* 3. Sidewalk Characters (physically clip cleanly inside building doors at x=102 and x=694 — NEVER fade!) */}
      <g clipPath="url(#clip-outdoor-sidewalk)">
        {/* Courier A (Blade Servers -> meets Worker B -> walks into DATABASES) */}
        <g ref={courierRef} className="ink" transform="translate(88, 396)">
          <g ref={courierBodyRef}>
            <line ref={legLRef} x1="-1.5" y1="-9" x2="-2" y2="0" strokeWidth="1.9" strokeLinecap="round" />
            <line ref={legRRef} x1="1.5" y1="-9" x2="2" y2="0" strokeWidth="1.9" strokeLinecap="round" />
            <path d="M-3.5 -16 h7 l1 8 h-9 z" className="city-surface" />
            <g ref={courierHeadRef}>
              <circle cx="0" cy="-20" r="4.1" className="city-surface" />
              <path d="M-4 -22 h9" strokeWidth="1.6" strokeLinecap="round" />
            </g>
            <line ref={armLRef} x1="-1" y1="-15" x2="-5" y2="-8" strokeWidth="1.6" strokeLinecap="round" />
            <g ref={armRRef}>
              <line x1="1" y1="-15" x2="5" y2="-9" strokeWidth="1.6" strokeLinecap="round" />
              {hasUmbrella ? (
                <g transform="translate(5, -9)">
                  <line x1="0" y1="0" x2="0" y2="-18" strokeWidth="1.4" />
                  <path d="M-11 -17 a11 9 0 0 1 22 0 z" fill="#ff4f38" stroke="#161616" strokeWidth="1.2" />
                </g>
              ) : hasLantern ? (
                <g transform="translate(6, -9)">
                  <line x1="0" y1="0" x2="0" y2="3" strokeWidth="1.1" />
                  <circle cx="0" cy="5.5" r="3" fill="#ffd233" stroke="#161616" strokeWidth="1" />
                </g>
              ) : (
                <rect x="3" y="-12" width="5.5" height="4.5" rx="0.8" fill="#ff4f38" stroke="#161616" strokeWidth="1" />
              )}
            </g>
          </g>
          <g ref={courierBubbleRef} transform="translate(0, -32)" style={{ opacity: 0 }}>
            <rect x="-8" y="-8" width="16" height="11" rx="3" className="city-surface" strokeWidth="1.2" />
            <text x="0" y="0" textAnchor="middle" fill="#ff4f38" stroke="none" fontSize="8" fontWeight="800">
              !
            </text>
          </g>
        </g>

        {/* Relief Worker B (DATABASES -> meets Courier A -> walks into Blade Servers) */}
        <g ref={peerRef} className="ink" transform="translate(708, 404)">
          <g ref={peerBodyRef}>
            <line ref={peerLegLRef} x1="-1.5" y1="-9" x2="-2" y2="0" strokeWidth="1.9" strokeLinecap="round" />
            <line ref={peerLegRRef} x1="1.5" y1="-9" x2="2" y2="0" strokeWidth="1.9" strokeLinecap="round" />
            <path d="M-3.5 -16 h7 l1 8 h-9 z" className="city-surface-muted" />
            <g ref={peerHeadRef}>
              <circle cx="0" cy="-20" r="4" className="city-surface" />
            </g>
            <line ref={peerArmLRef} x1="-1" y1="-15" x2="-5" y2="-9" strokeWidth="1.6" strokeLinecap="round" />
            <g>
              <line ref={peerArmRRef} x1="1" y1="-15" x2="5" y2="-9" strokeWidth="1.6" strokeLinecap="round" />
              {hasUmbrella && (
                <g transform="translate(5, -9)">
                  <line x1="0" y1="0" x2="0" y2="-18" strokeWidth="1.4" />
                  <path d="M-11 -17 a11 9 0 0 1 22 0 z" fill="#2563eb" stroke="#161616" strokeWidth="1.2" />
                </g>
              )}
            </g>
          </g>
        </g>

        {/* Resident C (autonomous lifestyle walker with umbrella/laptop/lantern & thought bubble) */}
        <g ref={citizenRef} className="ink" transform="translate(694, 404)">
          <g ref={citizenBodyRef}>
            <line ref={citizenLegLRef} x1="-1.5" y1="-9" x2="-2" y2="0" strokeWidth="1.8" strokeLinecap="round" />
            <line ref={citizenLegRRef} x1="1.5" y1="-9" x2="2" y2="0" strokeWidth="1.8" strokeLinecap="round" />
            <path d="M-3.2 -16 h6.4 l1 8 h-8.4 z" className="city-surface" />
            <g ref={citizenHeadRef}>
              <circle cx="0" cy="-20" r="3.9" className="city-surface" />
            </g>
            <line ref={citizenArmLRef} x1="-1" y1="-15" x2="-5" y2="-9" strokeWidth="1.5" strokeLinecap="round" />
            <g ref={citizenArmRRef}>
              <line x1="1" y1="-15" x2="5" y2="-9" strokeWidth="1.5" strokeLinecap="round" />
              {hasUmbrella ? (
                <g transform="translate(5, -9)">
                  <line x1="0" y1="0" x2="0" y2="-18" strokeWidth="1.3" />
                  <path d="M-10.5 -17 a10.5 8.5 0 0 1 21 0 z" fill="#16a34a" stroke="#161616" strokeWidth="1.2" />
                </g>
              ) : hasLantern ? (
                <g transform="translate(6, -9)">
                  <line x1="0" y1="0" x2="0" y2="3" strokeWidth="1.1" />
                  <circle cx="0" cy="5.5" r="2.6" fill="#ffd233" stroke="#161616" strokeWidth="1" />
                </g>
              ) : (
                <rect x="3" y="-11.5" width="4.8" height="4" rx="0.7" fill="#334155" stroke="#161616" strokeWidth="0.9" />
              )}
            </g>
          </g>
          <g ref={citizenBubbleRef} transform="translate(0, -35)" style={{ opacity: 0 }}>
            <rect x="-22" y="-10" width="44" height="14" rx="4" className="city-surface" stroke="#161616" strokeWidth="1.1" />
            <text x="0" y="0" textAnchor="middle" fill="#161616" stroke="none" fontSize="7.2" fontWeight="700">
              {citizenLabel}
            </text>
          </g>
        </g>

        {/* Friendly Lifestyle Meeting Speech Bubble above Courier A & Worker B */}
        <g ref={meetBubbleRef} transform="translate(483, 358)" style={{ opacity: 0 }}>
          <rect x="-26" y="-11" width="52" height="15" rx="4" className="city-surface" stroke="#161616" strokeWidth="1.2" />
          <text x="0" y="-0.5" textAnchor="middle" fill="#ff4f38" stroke="none" fontSize="7.4" fontWeight="800">
            {meetLabel}
          </text>
        </g>
      </g>

      {/* 4. Timed Single-Vehicle Street Traffic (Never 24/7, strictly 1 vehicle at a time) */}
      <g clipPath="url(#clip-street-bounds)">
        {/* Single API Buggy (nose/hood faces RIGHT +x, drives LEFT -> RIGHT nose-first on road!) */}
        <g ref={apiCarRef} className="ink" transform="translate(-260, 402)">
          <polygon points="78,-4 156,-12 156,14 78,4" stroke="none" className="warm-layer cartoon-lamp-cone" />
          <g className="warm-layer cartoon-rays" aria-hidden="true">
            <line x1="86" y1="-6" x2="100" y2="-11" />
            <line x1="86" y1="4" x2="100" y2="9" />
          </g>
          <path d="M-62 0 c6-24 38-36 74-30 l28 16 h26 c10 2 14 14 10 24 l-136 2 c-8-2-6-8-2-12 z" className="city-surface" />
          <path d="M-26 -28 l34 2 12 14 h-48 z" className="city-surface-muted" />
          <circle cx="74" cy="0" r="3.5" className="night-lamp-bulb" />
          <g ref={apiWheelLRef}>
            <circle cx="-32" cy="14" r="8" className="city-surface" />
            <line x1="-32" y1="10" x2="-32" y2="18" strokeWidth="1" />
          </g>
          <g ref={apiWheelRRef}>
            <circle cx="48" cy="12" r="8" className="city-surface" />
            <line x1="48" y1="8" x2="48" y2="16" strokeWidth="1" />
          </g>
          <text x="-10" y="1" textAnchor="middle" className="doodle-label-sm">
            API
          </text>
        </g>

        {/* Single GPU · DB Delivery Van */}
        <g ref={gpuTruckRef} className="ink" transform="translate(1720, 402)">
          <polygon points="-148,-12 -88,-16 -88,-4 -148,3" stroke="none" className="warm-layer cartoon-lamp-cone" />
          <g className="warm-layer cartoon-rays" aria-hidden="true">
            <line x1="-94" y1="-18" x2="-108" y2="-23" />
            <line x1="-94" y1="-4" x2="-108" y2="1" />
          </g>
          <path d="M-86 -8 c6-24 22-46 58-48 l22 4 v50 l-78 4 z" className="city-surface" />
          <circle cx="-86" cy="-10" r="3.8" className="night-lamp-bulb" />
          <polygon points="-6,-70 124,-94 150,-82 126,-8 -6,-2" className="city-surface" />
          <polygon points="-6,-70 124,-94 150,-82 16,-58" className="city-surface-muted" />
          <rect x="16" y="-54" width="76" height="26" rx="3" className="night-crt-screen" />
          <g ref={truckWheelLRef}>
            <circle cx="-50" cy="2" r="9" className="city-surface" />
            <line x1="-50" y1="-3" x2="-50" y2="7" strokeWidth="1" />
          </g>
          <g ref={truckWheelRRef}>
            <circle cx="84" cy="-4" r="9" className="city-surface" />
            <line x1="84" y1="-9" x2="84" y2="1" strokeWidth="1" />
          </g>
          <text x="54" y="-37" textAnchor="middle" className="doodle-label-sm night-crt-text">
            GPU · DB
          </text>
        </g>
      </g>
    </g>
  );
}
