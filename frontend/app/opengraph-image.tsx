import { ImageResponse } from "next/og";
import { PRODUCT_NAME } from "@/lib/config";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "64px",
          background: "linear-gradient(135deg, #0a0a0a 0%, #15121e 60%, #1c120d 100%)",
          color: "#f5f5f5",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "14px", fontSize: "26px", fontWeight: 700 }}>
          <div style={{ width: "22px", height: "22px", borderRadius: "6px", background: "#FF7A18" }} />
          <span>{PRODUCT_NAME}</span>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
          <div style={{ fontSize: "62px", fontWeight: 700, lineHeight: 1.08, letterSpacing: "-0.04em" }}>
            Discover verified open-source &amp; free tools.
          </div>
          <div style={{ fontSize: "24px", color: "#929292" }}>
            Hybrid intent search · Human verification · Self-hosted, AI, APIs &amp; OSS
          </div>
        </div>
        <div style={{ fontSize: "18px", color: "#3DDC84" }}>
          orbit finds · human-verified catalogue
        </div>
      </div>
    ),
    size
  );
}
