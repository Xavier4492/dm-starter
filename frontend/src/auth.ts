export async function getMatrixCredentials() {
  const base = import.meta.env.VITE_BACKEND_BASE_URL as string;
  const res = await fetch(base + "/auth/matrixToken", {
    method: "POST",
    headers: {
      "x-user-id": localStorage.getItem("devUserId") || "buyer1",
      "x-user-displayname": localStorage.getItem("devDisplayName") || "Buyer One"
    },
    credentials: "include"
  });
  if (!res.ok) throw new Error(await res.text());
  const j = await res.json();
  return j as { accessToken: string; userId: string };
}
