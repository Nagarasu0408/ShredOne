import React, { useEffect, useMemo, useState } from "react";
import {
  addDoc, collection, deleteDoc, doc, onSnapshot, orderBy, query, serverTimestamp
} from "firebase/firestore";
import { signOut } from "firebase/auth";
import { ref, uploadBytesResumable, getDownloadURL, deleteObject } from "firebase/storage";
import { auth, db, storage } from "./firebase";
import {
  Play, Plus, Search, X, Trash2, Clapperboard, Heart, Clock3,
  ChevronRight, Film, Info, LogOut
} from "lucide-react";

const DEFAULT_POSTER = "https://images.unsplash.com/photo-1489599849927-2ee91cede3ba?w=700&q=85";

function getDriveId(url = "") {
  const patterns = [/\/file\/d\/([a-zA-Z0-9_-]+)/, /[?&]id=([a-zA-Z0-9_-]+)/, /\/d\/([a-zA-Z0-9_-]+)/];
  for (const p of patterns) { const m = url.match(p); if (m) return m[1]; }
  return "";
}
function driveEmbed(url) {
  const id = getDriveId(url);
  return id ? `https://drive.google.com/file/d/${id}/preview` : "";
}
import WatchRoom, { Comments } from "./WatchRoom";
import Profile, { readDuration } from "./Profile";

export default function App({ user, isAdmin }) {
  const [file, setFile] = useState(null);
  const [showProfile, setShowProfile] = useState(false);
  const [progress, setProgress] = useState(null);
  const listKey = `shredone-watchlist-${user.uid}`;
  const [videos, setVideos] = useState([]);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("All");
  const [showAdd, setShowAdd] = useState(false);
  const [active, setActive] = useState(null);
  const [watchlist, setWatchlist] = useState(() => JSON.parse(localStorage.getItem(listKey) || "[]"));
  const [form, setForm] = useState({ title: "", category: "Family", year: new Date().getFullYear().toString(), description: "", driveUrl: "", poster: "" });
  const [notice, setNotice] = useState("");

  useEffect(() => {
    const q = query(collection(db, "videos"), orderBy("createdAt", "desc"));
    return onSnapshot(q, snap => setVideos(snap.docs.map(d => ({ id: d.id, ...d.data() }))), err => {
      setNotice("Couldn't load the library. Check your Firestore rules.");
      console.error(err);
    });
  }, []);

  const categories = useMemo(() => ["All", ...new Set(videos.map(v => v.category).filter(Boolean))], [videos]);
  const filtered = videos.filter(v =>
    (category === "All" || v.category === category) &&
    `${v.series || ""} ${v.title} ${v.category} ${v.description || ""}`.toLowerCase().includes(search.toLowerCase())
  );
  const episodesOf = name => videos.filter(v => v.series && v.series.toLowerCase() === name.toLowerCase())
    .sort((a, b) => a.season - b.season || a.episode - b.episode);
  // One card per series, opening its first episode
  const cards = [...new Map(filtered.map(v => v.series ? [v.series.toLowerCase(), episodesOf(v.series)[0]] : [v.id, v])).values()];
  const featured = videos.find(v => v.featured) || videos[0];

  async function addVideo(e) {
    e.preventDefault();
    if (progress !== null) return;
    if (!form.title.trim() || (!file && !getDriveId(form.driveUrl))) {
      setNotice("Enter a title, then choose a video file or paste a Drive link."); return;
    }
    if (file && file.size >= 500 * 1024 * 1024) { setNotice(`File is ${Math.round(file.size / 1048576)} MB. The limit is 500 MB.`); return; }
    if (file && !file.type.startsWith("video/")) { setNotice("This file type isn't recognised as video. Convert it to MP4."); return; }
    let storagePath = "", videoUrl = "";
    try {
      if (file) {
        storagePath = `videos/${user.uid}/${crypto.randomUUID()}-${file.name}`;
        const task = uploadBytesResumable(ref(storage, storagePath), file);
        setProgress(0);
        await new Promise((resolve, reject) => task.on("state_changed",
          s => setProgress(Math.round((s.bytesTransferred / s.totalBytes) * 100)), reject, resolve));
        videoUrl = await getDownloadURL(task.snapshot.ref);
      }
      const duration = videoUrl ? await readDuration(videoUrl) : 0;
      await addDoc(collection(db, "videos"), {
        series: (form.series || "").trim(), season: Number(form.season) || 1, episode: Number(form.episode) || 1,
        duration,
        ...form, title: form.title.trim(), driveUrl: file ? "" : form.driveUrl,
        poster: form.poster.trim() || DEFAULT_POSTER, videoUrl, storagePath, ownerUid: user.uid, ownerEmail: user.email, ownerName: user.displayName || user.email.split("@")[0], createdAt: serverTimestamp()
      });
      setForm({ series: form.series, season: form.season, episode: form.series ? (Number(form.episode) || 1) + 1 : "", title: "", category: "Family", year: new Date().getFullYear().toString(), description: "", driveUrl: "", poster: "" });
      setFile(null); setShowAdd(false); setNotice("Added to the family library.");
    } catch (err) {
      console.error(err);
      if (storagePath) deleteObject(ref(storage, storagePath)).catch(() => {});
      setNotice(`Couldn't save the video: ${err.code || err.message}`);
    } finally { setProgress(null); }
  }

  async function removeVideo(video) {
    if (!(isAdmin || video.ownerUid === user.uid) || !confirm(`Remove "${video.title}" from ShredOne?`)) return;
    try {
      if (video.storagePath) await deleteObject(ref(storage, video.storagePath))
        .catch(err => { if (err.code !== "storage/object-not-found") throw err; });
      await deleteDoc(doc(db, "videos", video.id));
      setActive(null); setNotice("Video removed.");
    } catch (err) { console.error(err); setNotice("Couldn't remove this video."); }
  }

  function toggleWatchlist(video) {
    const next = watchlist.includes(video.id) ? watchlist.filter(id => id !== video.id) : [...watchlist, video.id];
    setWatchlist(next); localStorage.setItem(listKey, JSON.stringify(next));
  }

  return <div className="app">
    <header className="nav">
      <a className="brand" href="#"><span className="brand-mark">S</span> SHRED<span>ONE</span></a>
      <nav><a className="nav-active" href="#home">Home</a><a href="#library">My Library</a><a href="#watchlist">Watchlist</a></nav>
      <div className="nav-right">
        <div className="search"><Search size={17}/><input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search titles..." /></div>
        <button className="add-btn" onClick={() => setShowAdd(true)}><Plus size={17}/> Add video</button>
        <button className="more-btn" onClick={() => setShowProfile(true)}>Studio</button>
        <button className="icon-btn" title={`Log out ${user.email}`} aria-label="Log out" onClick={() => signOut(auth)}><LogOut size={17}/></button>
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
            <button className="play-btn" onClick={() => setActive(featured)}><Play size={18} fill="currentColor"/> Play</button>
            <button className="more-btn" onClick={() => setActive(featured)}><Info size={18}/> More info</button>
          </div>
        </div>
        <div className="hero-label">SHREDONE ORIGINAL COLLECTION</div>
      </section>}

      <section className="welcome-row">
        <div><div className="eyebrow">MADE FOR YOUR PEOPLE</div><h2>Every moment, <em>together.</em></h2><p>Your family's movies, memories and favourites — all in one place.</p></div>
        <div className="library-count"><Clapperboard size={19}/><div><strong>{videos.length}</strong><span>VIDEOS IN LIBRARY</span></div></div>
      </section>

      <section id="library" className="library-section">
        <div className="section-head"><div><h2>Explore your library</h2><p>Pick something good to watch.</p></div>
          <div className="filters">{categories.map(c => <button key={c} className={category === c ? "filter active" : "filter"} onClick={() => setCategory(c)}>{c}</button>)}</div>
        </div>
        {cards.length ? <div className="movie-grid">{cards.map(v => <article className="movie-card" key={v.id}>
          <button className="poster" onClick={() => setActive(v)} style={{ backgroundImage: `url("${v.poster}")` }}>
            <span className="poster-play"><Play size={22} fill="currentColor"/></span><span className="poster-category">{v.category}</span>
          </button>
          <div className="card-info"><div><h3>{v.series || v.title}</h3><p>{v.series ? `Web series · ${episodesOf(v.series).length} episodes` : `${v.year || "Family video"} · ${v.category}`}</p></div>
            <button className={`heart ${watchlist.includes(v.id) ? "hearted" : ""}`} title="Add to watchlist" onClick={() => toggleWatchlist(v)}><Heart size={18} fill={watchlist.includes(v.id) ? "currentColor" : "none"}/></button>
          </div>
        </article>)}</div> : <div className="empty"><Film size={32}/><h3>No videos found</h3><p>Try another search or add a video.</p><button className="add-btn" onClick={() => setShowAdd(true)}><Plus size={16}/> Add video</button></div>}
      </section>

      <section id="watchlist" className="watchlist-section"><div className="section-head"><div><h2><Heart size={20}/> Your watchlist</h2><p>Saved for another movie night.</p></div></div>
        {videos.filter(v => watchlist.includes(v.id)).length ? <div className="watchlist-line">{videos.filter(v => watchlist.includes(v.id)).map(v => <button key={v.id} className="watch-item" onClick={() => setActive(v)}>{v.title}<ChevronRight size={16}/></button>)}</div> : <p className="muted">Tap the heart on any title to save it here.</p>}
      </section>
    </main>

    <footer><a className="brand footer-brand" href="#"><span className="brand-mark">S</span> SHRED<span>ONE</span></a><span>ONE FAMILY. ONE STREAMING HOME.</span><span>© {new Date().getFullYear()} SHREDONE</span></footer>

    {notice && <div className="toast" onClick={() => setNotice("")}>{notice}<X size={15}/></div>}

    {showProfile && <Profile user={user} videos={videos} onClose={() => setShowProfile(false)} onUpload={() => setShowAdd(true)} onDelete={removeVideo}/>}

    {showAdd && <div className="overlay" onMouseDown={e => e.target === e.currentTarget && setShowAdd(false)}><div className="modal">
      <div className="modal-head"><div><div className="eyebrow">GROW YOUR COLLECTION</div><h2>Add a video</h2></div><button className="icon-btn" onClick={() => setShowAdd(false)}><X/></button></div>
      <form onSubmit={addVideo}>
        <label>Web series name <span className="optional">(leave empty for a movie)</span><input list="series-list" value={form.series || ""} onChange={e => setForm({...form,series:e.target.value})}/></label>
        <datalist id="series-list">{[...new Set(videos.map(v => v.series).filter(Boolean))].map(n => <option key={n} value={n}/>)}</datalist>
        {form.series && <div className="form-row"><label>Season<input type="number" min="1" value={form.season || 1} onChange={e => setForm({...form,season:e.target.value})}/></label><label>Episode<input type="number" min="1" value={form.episode || 1} onChange={e => setForm({...form,episode:e.target.value})}/></label></div>}
        <label>Video title<input required placeholder="e.g. Diwali 2026 highlights" value={form.title} onChange={e => setForm({...form,title:e.target.value})}/></label>
        <div className="form-row"><label>Category<select value={form.category} onChange={e => setForm({...form,category:e.target.value})}><option>Family</option><option>Movies</option><option>Memories</option><option>Travel</option><option>Kids</option><option>Other</option></select></label><label>Year<input value={form.year} onChange={e => setForm({...form,year:e.target.value})}/></label></div>
        <label>Upload a video file<input type="file" accept="video/*" onChange={e => setFile(e.target.files[0] || null)}/></label>
        <label>Or paste a Google Drive link<input disabled={!!file} type="url" placeholder="https://drive.google.com/file/d/..." value={form.driveUrl} onChange={e => setForm({...form,driveUrl:e.target.value})}/><small>Set the Drive file's General access to “Anyone with the link – Viewer”.</small></label>
        <label>Thumbnail image URL <span className="optional">(optional)</span><input type="url" placeholder="https://..." value={form.poster} onChange={e => setForm({...form,poster:e.target.value})}/></label>
        <label>Description <span className="optional">(optional)</span><textarea rows="3" placeholder="A little about this video..." value={form.description} onChange={e => setForm({...form,description:e.target.value})}/></label>
        <button className="submit-btn" type="submit" disabled={progress !== null}><Plus size={17}/> {progress === null ? "Add to ShredOne" : `Uploading ${progress}%`}</button>
      </form>
      <p className="privacy-note"><Info size={14}/> Only add videos you have permission to share with your family.</p>
    </div></div>}

    {active && <div className="overlay player-overlay" onMouseDown={e => e.target === e.currentTarget && setActive(null)}><div className="player-modal">
      <div className="player-top"><div><span className="brand-mark mini">S</span><strong>{active.title}</strong></div><div className="player-tools">{(isAdmin || active.ownerUid === user.uid) && <button className="icon-btn" title="Remove video" onClick={() => removeVideo(active)}><Trash2 size={18}/></button>}<button className="icon-btn" onClick={() => setActive(null)}><X/></button></div></div>
      <div className="watch">{active.videoUrl ? <video key={active.id} onEnded={() => { const list = active.series ? episodesOf(active.series) : []; const next = list[list.findIndex(x => x.id === active.id) + 1]; if (next) setActive(next); }} className="drive-player" src={active.videoUrl} controls autoPlay playsInline/> : driveEmbed(active.driveUrl) ? <iframe className="drive-player" src={driveEmbed(active.driveUrl)} allow="autoplay; fullscreen" allowFullScreen title={active.title}/> : <div className="player-placeholder"><Film size={42}/><p>This video has no playable source.</p></div>}
      <WatchRoom key={active.id} videoId={active.id} user={user}/></div>
      <div className="player-caption"><div><h2>{active.title}</h2><p>{active.year} · {active.category} · {active.description}</p></div><button className={`heart ${watchlist.includes(active.id) ? "hearted" : ""}`} onClick={() => toggleWatchlist(active)}><Heart fill={watchlist.includes(active.id) ? "currentColor" : "none"}/></button></div>
      {active.series && <section className="comments"><h3>{active.series} episodes</h3>{episodesOf(active.series).map(ep => <button key={ep.id} className="watch-item episode" aria-current={ep.id === active.id} onClick={() => setActive(ep)}>S{ep.season} E{ep.episode} · {ep.title}<ChevronRight size={16}/></button>)}</section>}
      <Comments key={active.id} videoId={active.id} ownerUid={active.ownerUid} user={user}/>
      {!active.videoUrl && <div className="drive-hint"><a className="play-btn" href={`https://drive.google.com/file/d/${getDriveId(active.driveUrl)}/view`} target="_blank" rel="noreferrer">Open in Drive</a><Info size={15}/> Playback controls are provided by Google Drive. For custom Netflix-style controls, videos need a streaming-compatible source.</div>}
    </div></div>}
  </div>;
}
