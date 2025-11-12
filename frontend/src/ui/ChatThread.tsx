import React, { useEffect, useRef, useState } from "react";
import * as sdk from "matrix-js-sdk";

export default function ChatThread({ client, roomId }:
  { client: sdk.MatrixClient | null, roomId: string | null }) {
  const [events, setEvents] = useState<sdk.MatrixEvent[]>([]);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!client || !roomId) return;
    const room = client.getRoom(roomId);
    if (!room) return;
    const refresh = () => {
      setEvents(room.timeline.slice(-200));
      setTimeout(() => listRef.current?.scrollTo({ top: listRef.current.scrollHeight }), 50);
    };
    refresh();
    const handler = (ev: any, r: any) => { if (r?.roomId === roomId) refresh(); };
    client.on("Room.timeline", handler);
    return () => { client.removeListener("Room.timeline", handler); };
  }, [client, roomId]);

  return (
    <div className="messages" ref={listRef}>
      {events.map((ev) => {
        const c = ev.getContent();
        const t = ev.getType();
        const from = ev.getSender();
        let body: React.ReactNode = null;
        if (t === "m.room.message") {
          if (c.msgtype === "m.image" && c.url) {
            const mxurl = client?.mxcUrlToHttp(c.url, 800, 800, "scale");
            body = <img src={mxurl || ""} alt={c.body || "image"} style={{ maxWidth: "60%", borderRadius: 8 }} />;
          } else {
            body = <span>{c.body}</span>;
          }
        } else {
          body = <i>{t}</i>;
        }
        return (
          <div className="msg" key={ev.getId() || (ev.getTxnId() || Math.random())}>
            <div className="meta">{from}</div>
            <div>{body}</div>
          </div>
        );
      })}
    </div>
  );
}
