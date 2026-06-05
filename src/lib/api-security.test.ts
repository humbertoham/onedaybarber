import { describe, expect, it } from "vitest";
import { hasFilledHoneypot, rateLimitJson } from "./api-security";

describe("api security helpers", () => {
  it("detects filled honeypot fields", () => {
    expect(hasFilledHoneypot({ website: "" })).toBe(false);
    expect(hasFilledHoneypot({ company: "  " })).toBe(false);
    expect(hasFilledHoneypot({ honeypot: "bot-value" })).toBe(true);
  });

  it("returns the public Spanish rate-limit response without internals", async () => {
    const res = rateLimitJson(120);
    const body = await res.json();

    expect(res.status).toBe(429);
    expect(res.headers.get("Retry-After")).toBe("120");
    expect(body).toMatchObject({
      ok: false,
      error: "RATE_LIMITED",
      message: "Demasiados intentos. Intenta de nuevo mas tarde.",
    });
  });
});
