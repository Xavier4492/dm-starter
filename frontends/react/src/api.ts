const BASE = import.meta.env.VITE_BACKEND_BASE_URL;

async function api(path: string, init?: RequestInit) {
  const res = await fetch(`${BASE}${path}`, {
    ...init,
    headers: {
      ...(init?.headers || {}),
      // DEV ONLY headers for auth; replace with cookies/JWT in production.
      "x-user-id": localStorage.getItem("devUserId") || "buyer1",
      "x-user-displayname": localStorage.getItem("devDisplayName") || "Buyer One",
      "content-type": init?.body instanceof FormData ? undefined : "application/json"
    },
    credentials: "include"
  });
  if (!res.ok) throw new Error(await res.text());
  const ct = res.headers.get("content-type") || "";
  if (ct.includes("application/json")) return res.json();
  return res.text();
}

export const openDM = (buyerId: string, sellerId: string, adId?: string) =>
  api("/chat/open", { method: "POST", body: JSON.stringify({ buyerId, sellerId, adId }) });

export const sendText = (roomId: string, text: string) =>
  api("/chat/send", { method: "POST", body: JSON.stringify({ roomId, text }) });

export const uploadImage = async (file: File) => {
  const fd = new FormData();
  fd.append("file", file);
  return api("/chat/upload", { method: "POST", body: fd }) as Promise<{ mxcUri: string; filename: string }>;
};

export const sendImage = (roomId: string, mxcUri: string, filename: string) =>
  api("/chat/send", { method: "POST", body: JSON.stringify({ roomId, imageMxcUri: mxcUri, filename }) });

export const report = (roomId: string, eventId: string, reason: string) =>
  api("/chat/report", { method: "POST", body: JSON.stringify({ roomId, eventId, reason }) });

export const block = (targetUserId: string) =>
  api("/chat/block", { method: "POST", body: JSON.stringify({ targetUserId }) });
