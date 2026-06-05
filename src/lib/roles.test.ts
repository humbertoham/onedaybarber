import { Role } from "@prisma/client";
import { describe, expect, it } from "vitest";
import {
  canChangeRole,
  canManageUsers,
  canResetPassword,
  canToggleActive,
  isAdminRole,
  isSuperAdminRole,
  parseRole,
} from "./roles";

describe("role helpers", () => {
  it("allows ADMIN and SUPER_ADMIN into admin surfaces", () => {
    expect(isAdminRole(Role.ADMIN)).toBe(true);
    expect(isAdminRole(Role.SUPER_ADMIN)).toBe(true);
    expect(isAdminRole(Role.USER)).toBe(false);
  });

  it("reserves user management changes for SUPER_ADMIN", () => {
    expect(isSuperAdminRole(Role.SUPER_ADMIN)).toBe(true);
    expect(canManageUsers(Role.SUPER_ADMIN)).toBe(true);
    expect(canManageUsers(Role.ADMIN)).toBe(false);
  });

  it("only SUPER_ADMIN can change roles, including SUPER_ADMIN promotion", () => {
    expect(canChangeRole(Role.SUPER_ADMIN, Role.USER, Role.ADMIN)).toBe(true);
    expect(canChangeRole(Role.SUPER_ADMIN, Role.ADMIN, Role.SUPER_ADMIN)).toBe(true);
    expect(canChangeRole(Role.SUPER_ADMIN, Role.SUPER_ADMIN, Role.USER)).toBe(true);
    expect(canChangeRole(Role.ADMIN, Role.USER, Role.ADMIN)).toBe(false);
    expect(canChangeRole(Role.USER, Role.USER, Role.ADMIN)).toBe(false);
  });

  it("rejects unknown role values for transitions", () => {
    expect(canChangeRole(Role.SUPER_ADMIN, Role.USER, "OWNER")).toBe(false);
  });

  it("only SUPER_ADMIN can toggle active or reset passwords", () => {
    expect(canToggleActive(Role.SUPER_ADMIN, Role.ADMIN)).toBe(true);
    expect(canToggleActive(Role.ADMIN, Role.USER)).toBe(false);
    expect(canResetPassword(Role.SUPER_ADMIN, Role.USER)).toBe(true);
    expect(canResetPassword(Role.ADMIN, Role.USER)).toBe(false);
  });

  it("parseRole accepts known roles and rejects unknowns", () => {
    expect(parseRole("admin")).toBe(Role.ADMIN);
    expect(parseRole("SUPER_ADMIN")).toBe(Role.SUPER_ADMIN);
    expect(parseRole("user")).toBe(Role.USER);
    expect(parseRole("OWNER")).toBeNull();
    expect(parseRole(null)).toBeNull();
    expect(parseRole(42)).toBeNull();
  });
});
