import React, { useEffect, useState } from "react";
import { addDoc, collection, deleteDoc, doc, onSnapshot, orderBy, query, serverTimestamp, setDoc, updateDoc, where } from "firebase/firestore";
import { db, ADMIN_UID } from "./firebase";

const nameOf = user => user.displayName || user.email.split("@")[0];
const fail = err => { console.error(err); alert("That didn't work. Check that the new Firestore rules are published."); };

// Live list of a collection; pass a key so it resubscribes only when the path changes
function useDocs(makeQuery, key) {
  const [docs, setDocs] = useState([]);
  useEffect(() => {
    setDocs([]);
    if (!key) return;
    return onSnapshot(makeQuery(), s => setDocs(s.docs.map(d => ({ id: d.id, ...d.data({ serverTimestamps: "estimate" }) }))), err => console.error(err));
  }, [key]);
  return docs;
}

function Thread({ path, user, label }) {
  const items = useDocs(() => query(collection(db, ...path), orderBy("createdAt")), path.join("/"));
  const [text, setText] = useState("");
  async function send(e) {
    e.preventDefault();
    const value = text.trim();
    if (!value) return;
    setText("");
    try { await addDoc(collection(db, ...path), { uid: user.uid, name: nameOf(user), text: value, createdAt: serverTimestamp() }); }
    catch (err) { setText(value); fail(err); }
  }
  return { items, form: <form className="send" onSubmit={send}><input value={text} maxLength={300} onChange={e => setText(e.target.value)} placeholder={label} aria-label={label}/><button>Send</button></form> };
}

function PrivateChat({ path, user, title, onBack, onEnd }) {
  const { items, form } = Thread({ path, user, label: "Message" });
  return <><header><button onClick={onBack}>Back</button><strong>{title}</strong><button onClick={onEnd}>End chat</button></header>
    <div className="msgs">{items.map(m => <p key={m.id}><b>{m.uid === user.uid ? "You" : m.name}</b> {m.text}</p>)}</div>{form}</>;
}

export default function WatchRoom({ videoId, user }) {
  const [openId, setOpenId] = useState(null);
  const viewers = useDocs(() => collection(db, "videos", videoId, "viewers"), videoId);
  const chats = useDocs(() => query(collection(db, "videos", videoId, "chats"), where("members", "array-contains", user.uid)), videoId);

  useEffect(() => {
    const me = doc(db, "videos", videoId, "viewers", user.uid);
    const beat = () => setDoc(me, { name: nameOf(user), active: true, lastSeen: serverTimestamp() }).catch(err => console.error(err));
    beat();
    const timer = setInterval(beat, 30000);
    return () => { clearInterval(timer); updateDoc(me, { active: false, lastSeen: serverTimestamp() }).catch(() => {}); };
  }, [videoId]);

  const now = viewers.find(v => v.id === user.uid)?.lastSeen?.toMillis() || Date.now();
  const live = viewers.filter(v => v.active && now - (v.lastSeen?.toMillis() || 0) < 70000);
  const chatWith = id => chats.find(c => c.members.includes(id));
  const other = c => c.from === user.uid ? c.toName : c.fromName;
  const ref = c => doc(db, "videos", videoId, "chats", c.id);
  const open = chats.find(c => c.id === openId && c.status === "accepted");

  const request = v => setDoc(doc(db, "videos", videoId, "chats", [user.uid, v.id].sort().join("_")),
    { members: [user.uid, v.id], from: user.uid, to: v.id, fromName: nameOf(user), toName: v.name, status: "pending" }).catch(fail);

  if (open) return <aside className="room"><PrivateChat key={open.id} path={["videos", videoId, "chats", open.id, "messages"]} user={user} title={other(open)}
    onBack={() => setOpenId(null)} onEnd={() => deleteDoc(ref(open)).catch(fail)}/></aside>;

  // People who are watching, plus anyone I already have a request or chat with
  const people = live.filter(v => v.id !== user.uid);
  chats.forEach(c => { const id = c.members.find(m => m !== user.uid); if (!people.some(p => p.id === id)) people.push({ id, name: other(c), left: true }); });

  return <aside className="room">
    <header><strong>● {live.length} watching now</strong><span>{viewers.length} total viewers</span></header>
    <div className="msgs">
      {!people.length && <p>No one else is watching this right now.</p>}
      {people.map(p => { const c = chatWith(p.id); return <div className="person" key={p.id}>
        <span>{p.name}{p.left && <small> (left)</small>}</span>
        {!c ? <button onClick={() => request(p)}>Send request</button>
          : c.status === "accepted" ? <button onClick={() => setOpenId(c.id)}>Open chat</button>
          : c.to === user.uid ? <span><button onClick={() => updateDoc(ref(c), { status: "accepted" }).then(() => setOpenId(c.id)).catch(fail)}>Accept</button><button onClick={() => deleteDoc(ref(c)).catch(fail)}>Decline</button></span>
          : <button onClick={() => deleteDoc(ref(c)).catch(fail)}>Cancel request</button>}
      </div>; })}
    </div>
  </aside>;
}

export function Comments({ videoId, ownerUid, user }) {
  const { items, form } = Thread({ path: ["videos", videoId, "comments"], user, label: "Add a comment" });
  return <section className="comments"><h3>{items.length} comments</h3>{form}
    {[...items].reverse().map(c => <div className="person" key={c.id}><p><b>{c.name}</b> {c.text}</p>
      {[c.uid, ownerUid, ADMIN_UID].includes(user.uid) && <button onClick={() => deleteDoc(doc(db, "videos", videoId, "comments", c.id)).catch(fail)}>Delete</button>}</div>)}
  </section>;
}
