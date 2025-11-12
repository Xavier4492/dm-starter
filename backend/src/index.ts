import Fastify from "fastify";
import cors from "@fastify/cors";
import multipart from "@fastify/multipart";
import { config } from "./lib/config.js";
import { buildLogger } from "./lib/logger.js";
import { registerChatRoutes } from "./routes/chat.js";

const app = Fastify({ logger: buildLogger(config.LOG_LEVEL) });

await app.register(cors, {
  origin: config.CORS_ORIGIN,
  credentials: true
});
await app.register(multipart);

app.get("/healthz", async () => ({ ok: true }));

await registerChatRoutes(app);

app.listen({ port: config.PORT, host: "0.0.0.0" }).then(() => {
  app.log.info(`Backend listening on ${config.PORT}`);
});
