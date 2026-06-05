import { describe, expect, it } from "vitest";
import { getSecurityHeaders } from "./security-headers";

describe("security headers", () => {
  it("includes baseline production hardening headers", () => {
    const headers = Object.fromEntries(
      getSecurityHeaders().map((header) => [header.key, header.value])
    );

    expect(headers["X-Frame-Options"]).toBe("DENY");
    expect(headers["X-Content-Type-Options"]).toBe("nosniff");
    expect(headers["Referrer-Policy"]).toBe("strict-origin-when-cross-origin");
    expect(headers["Permissions-Policy"]).toContain("camera=()");
    expect(headers["Content-Security-Policy"]).toContain("frame-ancestors 'none'");
    expect(headers["Content-Security-Policy"]).toContain("mercadopago.com");
  });
});
