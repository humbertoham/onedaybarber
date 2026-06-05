import { describe, expect, it } from "vitest";
import {
  generatePasswordResetToken,
  hashPasswordResetToken,
} from "./password-reset-tokens";

describe("password reset tokens", () => {
  it("generates URL-safe tokens and stores only deterministic hashes", () => {
    const token = generatePasswordResetToken();
    const hash = hashPasswordResetToken(token);

    expect(token).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(token.length).toBeGreaterThan(30);
    expect(hash).toMatch(/^[a-f0-9]{64}$/);
    expect(hash).not.toBe(token);
    expect(hashPasswordResetToken(token)).toBe(hash);
  });
});
