import React, { useEffect, useMemo, useState } from "react";
import {
  addDoc, collection, deleteDoc, doc, onSnapshot, orderBy, query, serverTimestamp
} from "firebase/firestore";
import { db, firebaseReady } from "./firebase";
import {
  Play, Plus, Search, X, Trash2, Clapperboard, Heart, Clock3,
  ChevronRight, Film, Info, Github, ExternalLink
} from "lucide-react";

const KEY = "shredone-videos-v1";
const starter = [
  { id: "demo-1", title: "A Little Family Adventure", category: "Family", year: "2026", description: "Your next family movie night starts here. Add your own Google Drive videos to make this collection yours.", driveUrl: "", poster: "https://images.unsplash.com/photo-1478720568477-152d9b164e26?w=900&q=85", featured: true },
  { id: "demo-2", title: "Weekend Memories", category: "Memories", year: "2026", description: "The moments worth watching again.", driveUrl: "", poster: "https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?w=700&q=85" },
  { id: "demo-3", title: "Movie Night", category: "Movies", year: "2026", description: "Pick a seat. Get comfortable. Press play.", driveUrl: "", poster: "https://images.unsplash.com/photo-1489599849927-2ee91cede3ba?w=700&q=85" },
];

function getDriveId(url = "") {
  const patterns = [/\/file\/d\/([a-zA-Z0-9_-]+)/, /[?&]id=([a-zA-Z0-9_-]+)/, /\/d\/([a-zA-Z0-9_-]+)/];
  for (const p of patterns) { const m = url.match(p); if (m) return m[1]; }
  return "";
}
function driveEmbed(url) {
  const id = getDriveId(url);
  return id ? `https://drive.google.com/file/d/${id}/preview` : "";
}
function readLocal() {
  try { const v = JSON.parse(localStorage.getItem(KEY)); return Array.isArray(v) ? v : starter; }
  catch { return starter; }
}

export default function App() {
  const [videos, setVideos] = useState(() => readLocal());
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("All");
  const [showAdd, setShowAdd] = useState(false);
  const [active, setActive] = useState(null);
  const [watchlist, setWatchlist] = useState(() => JSON.parse(localStorage.getItem("shredone-watchlist") || "[]"));
  const [form, setForm] = useState({ title: "", category: "Family", year: new Date().getFullYear().toString(), description: "", driveUrl: "", poster: "" });
  const [notice, setNotice] = useState("");

  useEffect(() => {
    if (!firebaseReady) { localStorage.setItem(KEY, JSON.stringify(videos)); return; }
    const q = query(collection(db, "videos"), orderBy("createdAt", "desc"));
    return onSnapshot(q, snap => setVideos(snap.docs.map(d => ({ id: d.id, ...d.data() }))), err => {
      setNotice("Firebase connection issue. Check your Firestore rules and configuration.");
      console.error(err);
    });
  }, [videos.length]);

  const categories = useMemo(() => ["All", ...new Set(videos.map(v => v.category).filter(Boolean))], [videos]);
  const filtered = videos.filter(v =>
    (category === "All" || v.category === category) &&
    `${v.title} ${v.category} ${v.description || ""}`.toLowerCase().includes(search.toLowerCase())
  );
  const featured = videos.find(v => v.featured) || videos[0];

  async function addVideo(e) {
    e.preventDefault();
    if (!form.title.trim() || !getDriveId(form.driveUrl)) {
      setNotice("Enter a title and a valid Google Drive file link."); return;
    }
    const item = { ...form, title: form.title.trim(), poster: form.poster.trim() || "https://images.unsplash.com/photo-1489599849927-2ee91cede3ba?w=700&q=85", createdAt: firebaseReady ? serverTimestamp() : Date.now() };
    try {
      if (firebaseReady) await addDoc(collection(db, "videos"), item);
      else setVideos(prev => [{ ...item, id: crypto.randomUUID() }, ...prev]);
      setForm({ title: "", category: "Family", year: new Date().getFullYear().toString(), description: "", driveUrl: "", poster: "" });
      setShowAdd(false); setNotice(firebaseReady ? "Added to the family library." : "Added on this device. Connect Firebase to share across devices.");
    } catch (err) { console.error(err); setNotice("Could not save the video. Check your Firebase setup."); }
  }

  async function removeVideo(video) {
    if (!confirm(`Remove "${video.title}" from ShredOne?`)) return;
    try {
      if (firebaseReady && !String(video.id).startsWith("demo-")) await deleteDoc(doc(db, "videos", video.id));
      else setVideos(prev => prev.filter(v => v.id !== video.id));
      setActive(null);
      setNotice("Video removed.");
    } catch (err) { console.error(err); setNotice("Could not remove this video."); }
  }

  function toggleWatchlist(video) {
    const next = watchlist.includes(video.id) ? watchlist.filter(id => id !== video.id) : [...watchlist, video.id];
    setWatchlist(next); localStorage.setItem("shredone-watchlist", JSON.stringify(next));
  }

  return <div className="app">
    <header className="nav">
      <a className="brand" href="#"><span className="brand-mark">S</span> SHRED<span>ONE</span></a>
      <nav><a className="nav-active" href="#home">Home</a><a href="#library">My Library</a><a href="#watchlist">Watchlist</a></nav>
      <div className="nav-right">
        <div className="search"><Search size={17}/><input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search titles..." /></div>
        <button className="add-btn" onClick={() => setShowAdd(true)}><Plus size={17}/> Add video</button>
      </div>
    </header>

    <main id="home">
      {featured && <section className="hero" style={{ backgroundImage: `linear-gradient(90deg, #101010 0%, rgba(16,16,16,.91) 34%, rgba(16,16,16,.18) 100%), linear-gradient(0deg,#101010 0%,transparent 48%), url("${featured.poster}")` }}>
        <div className="hero-content">
          <div className="eyebrow"><span className="dot"/> THE FAMILY COLLECTION</div>
          <h1>{featured.title}</h1>
          <div className="meta"><span>{featured.year || "2026"}</span><span className="meta-pill">FAMILY PICK</span><span>{featured.category}</span></div>
          <p>{featured.description || "A special pick from your family library. Gather everyone and enjoy."}</p>
          <div className="hero-actions">
            <button className="play-btn" onClick={() => featured.driveUrl ? setActive(featured) : setShowAdd(true)}><Play size={18} fill="currentColor"/> Play</button>
            <button className="more-btn" onClick={() => featured.driveUrl ? setActive(featured) : setShowAdd(true)}><Info size={18}/> More info</button>
          </div>
        </div>
        <div className="hero-label">SHREDONE ORIGINAL COLLECTION</div>
      </section>}

      <section className="welcome-row">
        <div><div className="eyebrow">MADE FOR YOUR PEOPLE</div><h2>Every moment, <em>together.</em></h2><p>Your family's movies, memories and favourites — all in one place.</p></div>
        <div className="library-count"><Clapperboard size={19}/><div><strong>{videos.filter(v => v.driveUrl).length}</strong><span>VIDEOS IN LIBRARY</span></div></div>
      </section>

      <section id="library" className="library-section">
        <div className="section-head"><div><h2>Explore your library</h2><p>Pick something good to watch.</p></div>
          <div className="filters">{categories.map(c => <button key={c} className={category === c ? "filter active" : "filter"} onClick={() => setCategory(c)}>{c}</button>)}</div>
        </div>
        {filtered.length ? <div className="movie-grid">{filtered.map(v => <article className="movie-card" key={v.id}>
          <button className="poster" onClick={() => v.driveUrl ? setActive(v) : setShowAdd(true)} style={{ backgroundImage: `url("${v.poster}")` }}>
            <span className="poster-play"><Play size={22} fill="currentColor"/></span><span className="poster-category">{v.category}</span>
          </button>
          <div className="card-info"><div><h3>{v.title}</h3><p>{v.year || "Family video"} · {v.category}</p></div>
            <button className={`heart ${watchlist.includes(v.id) ? "hearted" : ""}`} title="Add to watchlist" onClick={() => toggleWatchlist(v)}><Heart size={18} fill={watchlist.includes(v.id) ? "currentColor" : "none"}/></button>
          </div>
        </article>)}</div> : <div className="empty"><Film size={32}/><h3>No videos found</h3><p>Try another search or add a video to your library.</p><button className="add-btn" onClick={() => setShowAdd(true)}><Plus size={16}/> Add your first video</button></div>}
      </section>

      <section id="watchlist" className="watchlist-section"><div className="section-head"><div><h2><Heart size={20}/> Your watchlist</h2><p>Saved for another movie night.</p></div></div>
        {videos.filter(v => watchlist.includes(v.id)).length ? <div className="watchlist-line">{videos.filter(v => watchlist.includes(v.id)).map(v => <button key={v.id} className="watch-item" onClick={() => setActive(v)}>{v.title}<ChevronRight size={16}/></button>)}</div> : <p className="muted">Tap the heart on any title to save it here.</p>}
      </section>
    </main>

    <footer><a className="brand footer-brand" href="#"><span className="brand-mark">S</span> SHRED<span>ONE</span></a><span>ONE FAMILY. ONE STREAMING HOME.</span><span>© {new Date().getFullYear()} SHREDONE</span></footer>

    {notice && <div className="toast" onClick={() => setNotice("")}>{notice}<X size={15}/></div>}

    {showAdd && <div className="overlay" onMouseDown={e => e.target === e.currentTarget && setShowAdd(false)}><div className="modal">
      <div className="modal-head"><div><div className="eyebrow">GROW YOUR COLLECTION</div><h2>Add a video</h2></div><button className="icon-btn" onClick={() => setShowAdd(false)}><X/></button></div>
      <form onSubmit={addVideo}>
        <label>Video title<input required placeholder="e.g. Diwali 2026 highlights" value={form.title} onChange={e => setForm({...form,title:e.target.value})}/></label>
        <div className="form-row"><label>Category<select value={form.category} onChange={e => setForm({...form,category:e.target.value})}><option>Family</option><option>Movies</option><option>Memories</option><option>Travel</option><option>Kids</option><option>Other</option></select></label><label>Year<input value={form.year} onChange={e => setForm({...form,year:e.target.value})}/></label></div>
        <label>Google Drive video link<input required type="url" placeholder="https://drive.google.com/file/d/..." value={form.driveUrl} onChange={e => setForm({...form,driveUrl:e.target.value})}/><small>Set the Drive file's General access to “Anyone with the link – Viewer”.</small></label>
        <label>Thumbnail image URL <span className="optional">(optional)</span><input type="url" placeholder="https://..." value={form.poster} onChange={e => setForm({...form,poster:e.target.value})}/></label>
        <label>Description <span className="optional">(optional)</span><textarea rows="3" placeholder="A little about this video..." value={form.description} onChange={e => setForm({...form,description:e.target.value})}/></label>
        <button className="submit-btn" type="submit"><Plus size={17}/> Add to ShredOne</button>
      </form>
      <p className="privacy-note"><Info size={14}/> Only add videos you have permission to share with your family.</p>
    </div></div>}

    {active && <div className="overlay player-overlay" onMouseDown={e => e.target === e.currentTarget && setActive(null)}><div className="player-modal">
      <div className="player-top"><div><span className="brand-mark mini">S</span><strong>{active.title}</strong></div><div className="player-tools"><button className="icon-btn" title="Remove video" onClick={() => removeVideo(active)}><Trash2 size={18}/></button><button className="icon-btn" onClick={() => setActive(null)}><X/></button></div></div>
      {driveEmbed(active.driveUrl) ? <iframe className="drive-player" src={driveEmbed(active.driveUrl)} allow="autoplay; fullscreen" allowFullScreen title={active.title}/> : <div className="player-placeholder"><Film size={42}/><p>This is a sample card. Add a Google Drive link to play a video.</p></div>}
      <div className="player-caption"><div><h2>{active.title}</h2><p>{active.year} · {active.category} · {active.description}</p></div><button className={`heart ${watchlist.includes(active.id) ? "hearted" : ""}`} onClick={() => toggleWatchlist(active)}><Heart fill={watchlist.includes(active.id) ? "currentColor" : "none"}/></button></div>
      <div className="drive-hint"><Info size={15}/> Playback controls are provided by Google Drive. For custom Netflix-style controls, videos need a streaming-compatible source.</div>
    </div></div>}
  </div>;
}
