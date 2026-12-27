import React, { useEffect, useState } from "react";
import { addDoc, collection, deleteDoc, doc, onSnapshot, updateDoc } from "firebase/firestore";
import { signOut } from "firebase/auth";
import { auth, db } from "./firebase";
import App from "./App";

const faces = ["🦁", "🐼", "🦊", "🐸", "🐯", "🦄", "🤖", "👻"];
const colors = ["#e4433a", "#2f7de1", "#1fa971", "#e8a317", "#8a4fd3", "#d9468f"];

export default function Profiles({ user, isAdmin }) {
  const [list, setList] = useState(null);
  // Remembered across refreshes; Auth.jsx clears it on logout
  const [activeId, setActiveId] = useState(() => localStorage.getItem("shredone-profile"));
  const [manage, setManage] = useState(false);
  const [edit, setEdit] = useState(null);
  const [error, setError] = useState("");
  const path = ["users", user.uid, "profiles"];
  const fail = () => setError("Couldn't save. Publish the new Firestore rules.");

  useEffect(() => onSnapshot(collection(db, ...path), s => setList(s.docs.map(d => ({ id: d.id, ...d.data() }))), () => { setList([]); fail(); }), []);

  if (!list) return <main className="gate"><p>Loading…</p></main>;
  const active = list.find(p => p.id === activeId);
  if (active) return <App key={active.id} user={user} isAdmin={isAdmin} profile={active} onSwitch={() => { localStorage.removeItem("shredone-profile"); setActiveId(null); }}/>;

  async function save(e) {
    e.preventDefault();
    const { id, ...data } = edit;
    if (!data.name.trim()) return;
    try {
      if (id) await updateDoc(doc(db, ...path, id), data); else await addDoc(collection(db, ...path), data);
      setEdit(null);
    } catch { fail(); }
  }

  if (edit) return <main className="gate"><form className="editor" onSubmit={save}>
    <h1>{edit.id ? "Edit profile" : "New profile"}</h1>
    <span className="face" style={{ background: edit.color }}>{edit.face}</span>
    <input required maxLength={20} placeholder="Name" aria-label="Name" value={edit.name} onChange={e => setEdit({ ...edit, name: e.target.value })}/>
    <div className="pick">{faces.map(f => <button type="button" key={f} aria-pressed={f === edit.face} onClick={() => setEdit({ ...edit, face: f })}>{f}</button>)}</div>
    <div className="pick">{colors.map(c => <button type="button" key={c} aria-label={`Colour ${c}`} aria-pressed={c === edit.color} style={{ background: c }} onClick={() => setEdit({ ...edit, color: c })}/>)}</div>
    {error && <p role="alert">{error}</p>}
    <button className="play-btn">Save</button>
    {edit.id && <button type="button" className="more-btn" onClick={() => deleteDoc(doc(db, ...path, edit.id)).then(() => setEdit(null)).catch(fail)}>Delete profile</button>}
    <button type="button" className="more-btn" onClick={() => setEdit(null)}>Cancel</button>
  </form></main>;

  return <main className="gate">
    <h1>{manage ? "Manage profiles" : "Who’s watching?"}</h1>
    <div className="faces">{list.map(p => <button key={p.id} onClick={() => manage ? setEdit(p) : (localStorage.setItem("shredone-profile", p.id), setActiveId(p.id))}>
      <span className="face" style={{ background: p.color }}>{p.face}</span>{p.name}{manage ? " ✎" : ""}</button>)}
      {list.length < 5 && <button onClick={() => setEdit({ name: "", face: faces[list.length], color: colors[list.length] })}><span className="face">+</span>Add profile</button>}
    </div>
    {error && <p role="alert">{error}</p>}
    <button className="more-btn" onClick={() => setManage(!manage)}>{manage ? "Done" : "Manage profiles"}</button>
    <button className="more-btn" onClick={() => signOut(auth)}>Log out</button>
  </main>;
}
