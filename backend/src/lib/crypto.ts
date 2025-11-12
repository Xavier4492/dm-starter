import { createHmac } from "node:crypto";

export function derivePassword(userId: string, secret: string) {
  return createHmac("sha256", secret).update(userId).digest("hex");
}

export function userIdToMxid(userId: string, serverName: string) {
  // Keep it simple and deterministic; ensure userId is already lowercase/alnum/-/_
  return `@u_${userId}:${serverName}`;
}
