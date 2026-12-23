import { describe, expect, it } from "vitest";
import { PRODUCT_NAME, sanitizeNextPath } from "@/lib/config";
import { decodeJwtPayload, ORBIT_AUTH_CLIENT_ID, ORBIT_AUTH_ISSUER } from "@/lib/orbit-auth";

describe("Orbit Central Auth & Routing Security", () => {
  it("exposes single PRODUCT_NAME constant and Orbit Central Auth defaults", () => {
    expect(PRODUCT_NAME).toBe("Orbit Finds");
    expect(ORBIT_AUTH_ISSUER).toBe("http://localhost:9000");
    expect(ORBIT_AUTH_CLIENT_ID).toBe("orbit-web-spa");
  });

  it("decodes JWT claims safely without throwing on malformed tokens", () => {
    const payload = Buffer.from(JSON.stringify({ sub: "user-123", email: "a@b.com" })).toString("base64url");
    const decoded = decodeJwtPayload(`header.${payload}.sig`);
    expect(decoded.sub).toBe("user-123");
    expect(decoded.email).toBe("a@b.com");
    expect(decodeJwtPayload("not-a-jwt")).toEqual({});
  });

  it("blocks open-redirect values in sanitizeNextPath", () => {
    expect(sanitizeNextPath("/dashboard/submit")).toBe("/dashboard/submit");
    expect(sanitizeNextPath("https://evil.example/phish")).toBe("/dashboard");
    expect(sanitizeNextPath("//evil.example")).toBe("/dashboard");
    expect(sanitizeNextPath("/\\evil.example")).toBe("/dashboard");
    expect(sanitizeNextPath("javascript:alert(1)")).toBe("/dashboard");
  });
});
