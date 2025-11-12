import pino from "pino";
export const buildLogger = (level: string) => pino({ level });
