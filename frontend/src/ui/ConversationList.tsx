import React from "react";

type Room = { roomId: string; name: string; last: string; unread: number };
export default function ConversationList({ rooms, active, onSelect }:
  { rooms: Room[], active: string | null, onSelect: (id: string) => void }) {
  return (
    <div>
      {rooms.map((r) => (
        <div key={r.roomId} className={"room " + (active === r.roomId ? "active" : "")}
             onClick={() => onSelect(r.roomId)}>
          <div style={{ display: "flex", justifyContent: "space-between" }}>
            <div>{r.name}</div>
            {r.unread ? <div style={{ fontSize: 12, background: "#111", color: "#fff", borderRadius: 12, padding: "0 6px" }}>{r.unread}</div> : null}
          </div>
          <div style={{ fontSize: 12, color: "#666" }}>{r.last}</div>
        </div>
      ))}
    </div>
  );
}
