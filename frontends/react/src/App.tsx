import React, { useEffect, useMemo, useState } from "react";
import MessagesPage from "./pages/Messages";

export default function App() {
  // Simple "dev identity" selector to simulate multiple users in local dev.
  const [userId, setUserId] = useState(localStorage.getItem("devUserId") || "buyer1");
  const [displayName, setDisplayName] = useState(localStorage.getItem("devDisplayName") || "Buyer One");

  useEffect(() => {
    localStorage.setItem("devUserId", userId);
    localStorage.setItem("devDisplayName", displayName);
  }, [userId, displayName]);

  return (
    <div className="app">
      <MessagesPage />
      <div style={{ position: "fixed", bottom: 10, right: 10, background: "#fff", border: "1px solid #eee", padding: 8, borderRadius: 6 }}>
        <div style={{ fontWeight: 600, marginBottom: 6 }}>Dev identity (local)</div>
        <div style={{ display: "flex", gap: 6 }}>
          <input value={userId} onChange={(e) => setUserId(e.target.value)} placeholder="x-user-id" />
          <input value={displayName} onChange={(e) => setDisplayName(e.target.value)} placeholder="x-user-displayname" />
        </div>
      </div>
    </div>
  );
}
