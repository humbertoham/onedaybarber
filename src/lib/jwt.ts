import { createHmac, randomUUID } from "node:crypto";
import jwt, { type SignOptions } from "jsonwebtoken";
import type { StringValue } from "ms";
import { sessionLifetime } from "./session-cookie";

export type JWTPayload = {
  sub: string;
  role: "USER" | "ADMIN" | "SUPER_ADMIN";
  email?: string;
  credentialTag?: string;
};

export function getJwtSecret() {
  const secret = process.env.JWT_SECRET;
  if (!secret || Buffer.byteLength(secret) < 32) throw new Error("JWT_SECRET is missing or too short");
  return secret;
}

export function passwordSessionTag(passwordHash: string) {
  return createHmac("sha256", getJwtSecret()).update("admin-password:" + passwordHash).digest("base64url");
}

export function signToken(
  payload: JWTPayload,
  expiresIn: StringValue | number = sessionLifetime,
) {
  const options: SignOptions = { expiresIn, jwtid: randomUUID(), algorithm: "HS256" };
  return jwt.sign(payload, getJwtSecret(), options);
}

export function verifyToken<T = JWTPayload>(token: string) {
  return jwt.verify(token, getJwtSecret(), { algorithms: ["HS256"] }) as T;
}
