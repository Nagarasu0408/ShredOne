import React, { useEffect, useRef, useState } from "react";
import { addDoc, collection, doc, limit, onSnapshot, orderBy, query, serverTimestamp, setDoc, updateDoc } from "firebase/firestore";
import { db } from "./firebase";

export default function WatchRoom({ videoId, user }) {
  const [viewers, setViewers] = useState([]);
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const list = useRef(null);
  const name = user.email.split("@")[0];
  const fail = err => { console.error(err); setError("Chat unavailable. Publish the new Firestore rules."); };

  useEffect(() => {
    const me = doc(db, "videos", videoId, "viewers", user.uid);
    const beat = () => setDoc(me, { name, active: true, lastSeen: serverTimestamp() }).catch(fail);
    beat();
    const timer = setInterval(beat, 30000);
    const stopViewers = onSnapshot(collection(db, "videos", videoId, "viewers"),
      s => setViewers(s.docs.map(d => ({ id: d.id, ...d.data({ serverTimestamps: "estimate" }) }))), fail);
    const stopChat = onSnapshot(query(collection(db, "videos", videoId, "messages"), orderBy("createdAt", "desc"), limit(50)),
      s => setMessages(s.docs.map(d => ({ id: d.id, ...d.data() })).reverse()), fail);
    return () => {
      clearInterval(timer); stopViewers(); stopChat();
      updateDoc(me, { active: false, lastSeen: serverTimestamp() }).catch(() => {});
    };
  }, [videoId]);

  useEffect(() => { if (list.current) list.current.scrollTop = list.current.scrollHeight; }, [messages]);

  async function send(e) {
    e.preventDefault();
    const message = text.trim();
    if (!message) return;
    setText("");
    try { await addDoc(collection(db, "videos", videoId, "messages"), { uid: user.uid, name, text: message, createdAt: serverTimestamp() }); }
    catch (err) { fail(err); setText(message); }
  }

  // My own heartbeat is the clock, so a wrong device time doesn't matter
  const now = viewers.find(v => v.id === user.uid)?.lastSeen?.toMillis() || Date.now();
  const live = viewers.filter(v => v.active && now - (v.lastSeen?.toMillis() || 0) < 70000);

  return <aside className="room">
    <header><strong>● {live.length} watching now</strong><span>{viewers.length} total viewers</span>
      <small>{live.map(v => v.name).join(", ")}</small></header>
    <div className="msgs" ref={list}>
      {messages.length ? messages.map(m => <p key={m.id}><b>{m.uid === user.uid ? "You" : m.name}</b> {m.text}</p>) : <p>No messages yet. Say hi.</p>}
    </div>
    {error && <p className="err">{error}</p>}
    <form onSubmit={send}><input value={text} maxLength={300} onChange={e => setText(e.target.value)} placeholder="Type a message" aria-label="Message"/><button>Send</button></form>
  </aside>;
}
