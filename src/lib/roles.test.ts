import { describe, expect, it } from "vitest";
import { isAdminRole } from "./roles";

describe("staff authorization roles", () => {
  it.each(["ADMIN", "SUPER_ADMIN"])("accepts %s", (role) => expect(isAdminRole(role)).toBe(true));
  it.each(["USER", "admin", "", null, undefined])("rejects %s", (role) => expect(isAdminRole(role)).toBe(false));
});
