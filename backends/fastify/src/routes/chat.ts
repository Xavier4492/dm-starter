import { FastifyInstance } from "fastify";
import { z } from "zod";
import { StorageMemory } from "../services/StorageMemory.js";
import { MatrixService } from "../services/MatrixService.js";
import { getAuthUser } from "../middleware/auth.js";
import { randomUUID } from "node:crypto";

const storage = new StorageMemory();
const matrix = new MatrixService(storage);

export async function registerChatRoutes(app: FastifyInstance) {
  // Ensure DM exists between two users and return { roomId }
  app.post("/chat/open", async (req, reply) => {
    try {
      const auth = getAuthUser(req);
      const body = z.object({
        buyerId: z.string(),
        sellerId: z.string(),
        adId: z.string().optional()
      }).parse(req.body ?? {});

      if (auth.userId !== body.buyerId) {
        return reply.status(403).send({ error: "buyerId must match authenticated user" });
      }

      // TODO: Apply anti-spam/opening policy (rate limits, ad status)
      const roomId = await matrix.getOrCreateDM(body.buyerId, body.sellerId);
      return { roomId };
    } catch (e: any) {
      req.log.error(e);
      return reply.status(400).send({ error: e.message || "bad_request" });
    }
  });

  // Send message (text or image mxc) into a room as the authenticated user
  app.post("/chat/send", async (req, reply) => {
    try {
      const auth = getAuthUser(req);
      const body = z.object({
        roomId: z.string(),
        text: z.string().optional(),
        imageMxcUri: z.string().optional(),
        filename: z.string().optional()
      }).parse(req.body ?? {});

      if (!body.text && !body.imageMxcUri) {
        return reply.status(400).send({ error: "Provide text or imageMxcUri" });
      }

      // TODO: Apply sending policy (throttling, content checks, etc.)
      if (body.text) {
        await matrix.sendTextMessage(auth.userId, body.roomId, body.text);
      } else if (body.imageMxcUri) {
        const name = body.filename || "image";
        await matrix.sendImageMessage(auth.userId, body.roomId, body.imageMxcUri, name);
      }

      return { ok: true };
    } catch (e: any) {
      req.log.error(e);
      return reply.status(400).send({ error: e.message || "bad_request" });
    }
  });

  // Multipart upload: forwards the file to Synapse media repo as the authenticated user.
  app.post("/chat/upload", async (req, reply) => {
    try {
      const auth = getAuthUser(req);
      const mp = await req.file();
      if (!mp) return reply.status(400).send({ error: "No file" });
      const filename = mp.filename || "upload.bin";
      const chunks: Buffer[] = [];
      for await (const part of mp.file) chunks.push(Buffer.from(part));
      const buf = Buffer.concat(chunks);
      const mxc = await matrix.uploadMediaAsUser(auth.userId, filename, mp.mimetype, buf);
      return { mxcUri: mxc, filename };
    } catch (e: any) {
      req.log.error(e);
      return reply.status(400).send({ error: e.message || "upload_failed" });
    }
  });

  // Report a message
  app.post("/chat/report", async (req, reply) => {
    try {
      const auth = getAuthUser(req);
      const body = z.object({
        roomId: z.string(),
        eventId: z.string(),
        reason: z.string().min(3)
      }).parse(req.body ?? {});
      await matrix.reportEvent(auth.userId, body.roomId, body.eventId, body.reason);
      // Optionally store report for staff dashboard
      const report = {
        id: randomUUID(),
        roomId: body.roomId,
        eventId: body.eventId,
        reporterId: auth.userId,
        reason: body.reason,
        createdAt: new Date().toISOString(),
        status: "open" as const
      };
      await storage.saveReport(report);
      return { ok: true };
    } catch (e: any) {
      req.log.error(e);
      return reply.status(400).send({ error: e.message || "report_failed" });
    }
  });

  // Block user
  app.post("/chat/block", async (req, reply) => {
    try {
      const auth = getAuthUser(req);
      const body = z.object({
        targetUserId: z.string()
      }).parse(req.body ?? {});
      // Add to ignored list for auth.userId
      const targetMxid = `@u_${body.targetUserId}:${process.env.SYNAPSE_SERVER_NAME || "chat.local"}`;
      await matrix.ignoreUser(auth.userId, targetMxid);
      await storage.saveBlock({
        id: randomUUID(),
        blockerId: auth.userId,
        blockedId: body.targetUserId,
        createdAt: new Date().toISOString()
      });
      return { ok: true };
    } catch (e: any) {
      req.log.error(e);
      return reply.status(400).send({ error: e.message || "block_failed" });
    }
  });
}
