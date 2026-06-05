import { describe, expect, it } from "vitest";
import { adminNavItems, navItems } from "./navItems";

describe("navigation visibility data", () => {
  it("does not expose admin links in the public marketing nav", () => {
    expect(navItems.map((item) => item.label)).not.toContain("Admin");
    expect(navItems.map((item) => item.href)).not.toContain("/admin");
  });

  it("keeps admin routes in the admin-only sidebar data", () => {
    expect(adminNavItems.map((item) => item.href)).toContain("/admin");
    expect(adminNavItems.map((item) => item.href)).toContain("/admin/usuarios");
  });
});
