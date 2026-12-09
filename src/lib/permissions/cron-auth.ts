import { timingSafeEqual } from "crypto";

export function verifyCronAuthorization(
  authorizationHeader: string | null,
  expectedSecret: string | undefined
): boolean {
  if (!expectedSecret || !authorizationHeader) {
    return false;
  }

  const expected = `Bearer ${expectedSecret}`;
  const actualBuf = Buffer.from(authorizationHeader, "utf8");
  const expectedBuf = Buffer.from(expected, "utf8");

  if (actualBuf.length !== expectedBuf.length) {
    return false;
  }

  return timingSafeEqual(actualBuf, expectedBuf);
}
