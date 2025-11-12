import dotenv from "dotenv";
dotenv.config();

function must(name: string, def?: string) {
  const v = process.env[name] ?? def;
  if (!v) throw new Error(`Missing env: ${name}`);
  return v;
}

export const config = {
  SYNAPSE_BASE_URL: must("SYNAPSE_BASE_URL"),
  SYNAPSE_SERVER_NAME: must("SYNAPSE_SERVER_NAME"),
  SYNAPSE_ADMIN_TOKEN: must("SYNAPSE_ADMIN_TOKEN"),
  MATRIX_USER_SECRET: must("MATRIX_USER_SECRET"),
  PORT: Number(must("PORT", "8080")),
  LOG_LEVEL: must("LOG_LEVEL", "info"),
  CORS_ORIGIN: must("CORS_ORIGIN", "*")
} as const;
