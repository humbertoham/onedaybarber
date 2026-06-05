import { describe, expect, it } from "vitest";
import {
  getDefaultRedirectForRole,
  getPostLoginRedirect,
  sanitizeNextPath,
} from "./auth-redirect";

describe("auth redirect helpers", () => {
  it("rejects open redirects", () => {
    expect(sanitizeNextPath("https://evil.test/admin")).toBeNull();
    expect(sanitizeNextPath("//evil.test")).toBeNull();
    expect(sanitizeNextPath("admin")).toBeNull();
  });

  it("sends users and admins to the right default destination", () => {
    expect(getDefaultRedirectForRole("USER")).toBe("/cuenta");
    expect(getDefaultRedirectForRole("ADMIN")).toBe("/admin");
    expect(getDefaultRedirectForRole("SUPER_ADMIN")).toBe("/admin");
  });

  it("does not let normal users follow an admin next path", () => {
    expect(getPostLoginRedirect("USER", "/admin/citas")).toBe("/no-autorizado");
    expect(getPostLoginRedirect("ADMIN", "/admin/citas")).toBe("/admin/citas");
    expect(getPostLoginRedirect("USER", "/mis-citas")).toBe("/mis-citas");
  });
});
