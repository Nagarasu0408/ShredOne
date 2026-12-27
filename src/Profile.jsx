import React, { useEffect, useState } from "react";
import { collection, doc, getDocs, updateDoc } from "firebase/firestore";
import { updateProfile } from "firebase/auth";
import { X, LayoutDashboard, Film, BarChart3, UserRound, Pencil, Trash2, Upload } from "lucide-react";
import { db, ADMIN_UID } from "./firebase";
import { tally } from "./Home";

export function readDuration(url) {
  return new Promise(resolve => {
    const v = document.createElement("video");
    const done = s => { clearTimeout(t); resolve(Number.isFinite(s) ? Math.round(s) : 0); };
    const t = setTimeout(() => done(0), 8000);
    v.preload = "metadata"; v.onloadedmetadata = () => done(v.duration); v.onerror = () => done(0);
    v.src = url;
  });
}
const clock = s => `${Math.floor(s / 3600)}h ${Math.floor(s / 60) % 60}m ${s % 60}s`;

const tabs = [["Dashboard", LayoutDashboard], ["Content", Film], ["Analytics", BarChart3], ["Profile", UserRound]];

export default function Studio({ user, videos, onClose, onUpload, onDelete }) {
  const isAdmin = user.uid === ADMIN_UID;
  const mine = isAdmin ? videos : videos.filter(v => v.ownerUid === user.uid);
  const [tab, setTab] = useState("Dashboard");
  const [name, setName] = useState(user.displayName || user.email.split("@")[0]);
  const [stats, setStats] = useState({});
  const [edit, setEdit] = useState(null);
  const [status, setStatus] = useState("");

  useEffect(() => {
    let on = true;
    Promise.all(mine.map(async v => {
      const [viewers, chat, rated] = await Promise.all(["viewers", "comments", "ratings"].map(c => getDocs(collection(db, "videos", v.id, c))));
      return [v.id, {
        viewers: viewers.docs.map(d => d.id).filter(id => id !== user.uid),
        messages: chat.size,
        points: tally(rated.docs.map(d => d.data())).likers.filter(id => id !== v.ownerUid).length,
        seconds: v.duration || (v.videoUrl ? await readDuration(v.videoUrl) : 0)
      }];
    })).then(r => on && setStats(Object.fromEntries(r))).catch(() => on && setStatus("Couldn't load your stats."));
    return () => { on = false; };
  }, [videos]);

  const get = v => stats[v.id] || { viewers: [], messages: 0, points: 0, seconds: 0 };
  const sum = key => mine.reduce((t, v) => t + (key === "viewers" ? get(v).viewers.length : get(v)[key]), 0);
  const top = [...mine].sort((a, b) => get(b).viewers.length - get(a).viewers.length);
  const max = Math.max(1, ...mine.map(v => get(v).viewers.length));
  const cards = [["Creator points", sum("points")], ["Videos", mine.length], ["People reached", new Set(mine.flatMap(v => get(v).viewers)).size], ["Comments", sum("messages")], ["Total runtime", clock(sum("seconds"))]];

  async function saveName(e) {
    e.preventDefault();
    if (!name.trim()) return;
    try {
      await updateProfile(user, { displayName: name.trim() });
      await user.getIdToken(true);
      setStatus("Name saved.");
    } catch { setStatus("Couldn't save your name. Try again."); }
  }
  async function saveVideo(e) {
    e.preventDefault();
    if (!edit.title.trim()) return;
    try {
      await updateDoc(doc(db, "videos", edit.id), { title: edit.title.trim(), description: edit.description });
      setEdit(null); setStatus("Video updated.");
    } catch { setStatus("Couldn't update. Publish the new Firestore rules."); }
  }

  const bars = <div className="panel"><h3>Viewers per video</h3>{top.map(v => <div className="bar" key={v.id}>
    <span>{v.title}</span><i><b style={{ width: `${get(v).viewers.length / max * 100}%` }}/></i><em>{get(v).viewers.length}</em></div>)}
    {!mine.length && <p>Upload a video to see numbers here.</p>}</div>;

  return <div className="studio">
    <aside>
      <div className="avatar">{name[0]?.toUpperCase()}</div><strong>{user.displayName || name}</strong><small>{user.email}</small>
      {tabs.map(([t, Icon]) => <button key={t} aria-current={tab === t} onClick={() => { setTab(t); setStatus(""); }}><Icon size={17}/>{t}</button>)}
      <button onClick={onClose}><X size={17}/>Close studio</button>
    </aside>
    <section>
      <div className="studio-head"><h2>{tab}</h2><button className="add-btn" onClick={onUpload}><Upload size={16}/>Upload</button></div>
      {status && <p role="status">{status}</p>}
      {(tab === "Dashboard" || tab === "Analytics") && <><div className="stats">{cards.map(([l, n]) => <div key={l}><strong>{n}</strong>{l}</div>)}</div>{bars}</>}
      {tab === "Content" && <div className="table"><table>
        <thead><tr><th>Video</th>{isAdmin && <th>Uploaded by</th>}<th>Uploaded</th><th>Runtime</th><th>Viewers</th><th>Comments</th><th>Actions</th></tr></thead>
        <tbody>{mine.map(v => <tr key={v.id}>
          <td data-l="Video"><img src={v.poster} alt=""/>{v.title}</td>
          {isAdmin && <td data-l="Uploaded by">{v.ownerName || "Unknown"}<br/><small>{v.ownerEmail || v.ownerUid}</small></td>}
          <td data-l="Uploaded">{v.createdAt?.toDate?.().toLocaleDateString() || "Just now"}</td>
          <td data-l="Runtime">{get(v).seconds ? clock(get(v).seconds) : "Unknown"}</td>
          <td data-l="Viewers">{get(v).viewers.length}</td><td data-l="Comments">{get(v).messages}</td>
          <td data-l="Actions"><button className="icon-btn" aria-label="Edit" onClick={() => setEdit({ id: v.id, title: v.title, description: v.description || "" })}><Pencil size={15}/></button>
            <button className="icon-btn" aria-label="Delete" onClick={() => onDelete(v)}><Trash2 size={15}/></button></td>
        </tr>)}</tbody></table>{!mine.length && <p>No uploads yet.</p>}</div>}
      {tab === "Profile" && <form className="panel" onSubmit={saveName}>
        <label>Display name<input required maxLength={30} value={name} onChange={e => setName(e.target.value)}/></label>
        <button className="submit-btn">Save name</button></form>}
    </section>
    {edit && <div className="overlay"><form className="modal" onSubmit={saveVideo}>
      <label>Title<input required value={edit.title} onChange={e => setEdit({ ...edit, title: e.target.value })}/></label>
      <label>Description<textarea rows="3" value={edit.description} onChange={e => setEdit({ ...edit, description: e.target.value })}/></label>
      <button className="submit-btn">Save changes</button><button type="button" className="more-btn" onClick={() => setEdit(null)}>Cancel</button>
    </form></div>}
  </div>;
}
