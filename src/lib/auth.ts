import { createHmac, timingSafeEqual } from "node:crypto";

function getSecret() {
  const secret = process.env.AUTH_COOKIE_SECRET;
  if (!secret) throw new Error("AUTH_COOKIE_SECRET missing");
  return secret;
}

function getPassword() {
  const password = process.env.INTERNAL_APP_PASSWORD;
  if (!password) throw new Error("INTERNAL_APP_PASSWORD missing");
  return password;
}

export function signAuthToken() {
  const hmac = createHmac("sha256", getSecret());
  hmac.update(getPassword());
  return hmac.digest("hex");
}

export function validatePassword(input: string) {
  const expected = Buffer.from(getPassword(), "utf8");
  const provided = Buffer.from(input, "utf8");
  if (expected.length !== provided.length) return false;
  return timingSafeEqual(expected, provided);
}

export function validateAuthToken(token?: string) {
  if (!token) return false;
  const expected = Buffer.from(signAuthToken(), "utf8");
  const provided = Buffer.from(token, "utf8");
  if (expected.length !== provided.length) return false;
  return timingSafeEqual(expected, provided);
}
