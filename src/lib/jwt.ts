import jwt, { type Secret, type SignOptions } from "jsonwebtoken";
import type { StringValue } from "ms";

export type JWTPayload = {
  sub: string;
  role: "USER" | "ADMIN" | "SUPER_ADMIN";
  email?: string;
};

function getJwtSecret(): Secret {
  const secret = process.env.JWT_SECRET;
  if (!secret) throw new Error("Missing JWT_SECRET");
  return secret;
}

export function signToken(
  payload: JWTPayload,
  expiresIn: StringValue | number = "7d"
) {
  const options: SignOptions = { expiresIn };
  return jwt.sign(payload, getJwtSecret(), options);
}

export function verifyToken<T = JWTPayload>(token: string) {
  return jwt.verify(token, getJwtSecret()) as T;
}
