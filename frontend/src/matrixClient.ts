import * as sdk from "matrix-js-sdk";

const MATRIX_BASE = import.meta.env.VITE_MATRIX_BASE_URL as string;

export function createClient(accessToken: string, userId: string) {
  const client = sdk.createClient({
    baseUrl: MATRIX_BASE,
    accessToken,
    userId
  });
  return client;
}
