import React, { useEffect, useMemo, useRef, useState } from "react";
import { createClient } from "../matrixClient";
import * as sdk from "matrix-js-sdk";
import { openDM, sendText, uploadImage, sendImage } from "../api";
import ConversationList from "../ui/ConversationList";
import ChatThread from "../ui/ChatThread";
import Composer from "../ui/Composer";

type RoomSummary = {
  roomId: string;
  otherUserId?: string;
  name: string;
  last: string;
  unread: number;
};

export default function MessagesPage() {
  const [client, setClient] = useState<sdk.MatrixClient | null>(null);
  const [rooms, setRooms] = useState<RoomSummary[]>([]);
  const [activeRoom, setActiveRoom] = useState<string | null>(null);
  const syncingRef = useRef(false);

  // Dev: obtain a Matrix token by letting the backend login for us when we open a DM the first time.
  // For a full solution, expose /auth/matrixToken in backend that provisions+logins user and returns token.
  async function ensureMatrixClient() {
    if (client) return client;
    // Ask backend to provision+login us and return a Matrix token/userId
    const res = await fetch((import.meta.env.VITE_BACKEND_BASE_URL as string) + "/auth/matrixToken", {
      method: "POST",
      headers: {
        "x-user-id": localStorage.getItem("devUserId") || "buyer1",
        "x-user-displayname": localStorage.getItem("devDisplayName") || "Buyer One"
      },
      credentials: "include"
    });
    if (!res.ok) return null;
    const { accessToken, userId } = await res.json();
    const c = createClient(accessToken, userId);
    await c.startClient({ initialSyncLimit: 20 });
    setClient(c);
    return c;
  }

  useEffect(() => {
    (async () => {
      const c = await ensureMatrixClient();
      if (!c || syncingRef.current) return;
      syncingRef.current = true;

      c.on("Room.timeline", () => refreshRooms(c));
      c.on("sync", (state) => {
        if (state === "SYNCING" || state === "PREPARED") refreshRooms(c);
      });
      refreshRooms(c);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function refreshRooms(c: sdk.MatrixClient) {
    const allRooms = c.getRooms();
    const dms = allRooms.filter((r) => {
      const my = r.getMyMembership() === "join";
      const members = r.getJoinedMembers().map((m) => m.userId);
      return my && members.length === 2; // crude DM detection
    });
    const summaries: RoomSummary[] = dms.map((r) => {
      const members = r.getJoinedMembers().map((m) => m.userId);
      const other = members.find((m) => m !== c.getUserId()) || undefined;
      const lastEv = r.timeline[r.timeline.length - 1];
      const last = lastEv ? (lastEv.getContent()?.body || lastEv.getType()) : "";
      const unread = r.getUnreadNotificationCount("total");
      return { roomId: r.roomId, otherUserId: other, name: other || r.name, last, unread };
    }).sort((a, b) => (a.last < b.last ? 1 : -1));
    setRooms(summaries);
    if (!activeRoom && summaries[0]) setActiveRoom(summaries[0].roomId);
  }

  async function handleSendText(text: string) {
    if (!activeRoom) return;
    await sendText(activeRoom, text);
  }

  async function handleSendImage(file: File) {
    if (!activeRoom) return;
    const { mxcUri, filename } = await uploadImage(file);
    await sendImage(activeRoom, mxcUri, filename);
  }

  return (
    <div className="app">
      <div className="sidebar">
        <div className="header">Mes messages</div>
        <ConversationList rooms={rooms} active={activeRoom} onSelect={setActiveRoom} />
      </div>
      <div className="thread">
        <ChatThread client={client} roomId={activeRoom} />
        <Composer onSendText={handleSendText} onSendImage={handleSendImage} />
      </div>
    </div>
  );
}
