import React, { useRef, useState } from "react";

export default function Composer({ onSendText, onSendImage }:
  { onSendText: (text: string) => Promise<void>, onSendImage: (file: File) => Promise<void> }) {
  const [text, setText] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  async function send() {
    const t = text.trim();
    if (!t) return;
    await onSendText(t);
    setText("");
  }

  async function onFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (!f) return;
    await onSendImage(f);
    if (fileRef.current) fileRef.current.value = "";
  }

  return (
    <div className="composer">
      <textarea
        placeholder="Écrire un message…"
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.shiftKey) {
            e.preventDefault();
            send();
          }
        }}
      />
      <input type="file" accept="image/*" ref={fileRef} onChange={onFileChange} />
      <button onClick={send}>Envoyer</button>
    </div>
  );
}
