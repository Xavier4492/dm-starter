import { FastifyRequest } from "fastify";

/**
 * Replace this with your real auth.
 * For dev: we accept headers 'x-user-id' and 'x-user-displayname' as the authenticated user identity.
 */
export function getAuthUser(req: FastifyRequest): { userId: string; displayName?: string } {
  const userId = String(req.headers["x-user-id"] || "");
  if (!userId) throw new Error("Unauthenticated: missing x-user-id");
  const displayName = req.headers["x-user-displayname"] ? String(req.headers["x-user-displayname"]) : undefined;
  return { userId, displayName };
}
