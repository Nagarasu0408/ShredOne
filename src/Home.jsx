import React, { useEffect, useRef, useState } from "react";
import { collection, deleteDoc, doc, onSnapshot, setDoc } from "firebase/firestore";
import { db } from "./firebase";
import { Play, Info, ThumbsUp, ThumbsDown, ChevronLeft, ChevronRight } from "lucide-react";

export function Logo({ size = 34 }) {
  return <svg className="logo" width={size} height={size} viewBox="0 0 40 40" aria-hidden="true">
    <defs><linearGradient id="shred" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#ff9a3c"/><stop offset="1" stopColor="#e4263f"/></linearGradient></defs>
    {/* A play button shredded into two offset slices */}
    <path d="M7 6Q7 2 11 4L31 15L7 21Z" fill="url(#shred)"/><path d="M9 25L35 18Q38 20 35 22L13 36Q9 38 9 34Z" fill="url(#shred)"/>
  </svg>;
}

// Newest first; a web series appears once and opens at episode 1
function titles(videos) {
  const map = new Map();
  videos.forEach(v => {
    const key = v.series ? v.series.toLowerCase() : v.id;
    const old = map.get(key);
    const earlier = old && (v.season - old.first.season || v.episode - old.first.episode) < 0;
    map.set(key, { key, series: v.series, count: (old?.count || 0) + 1, first: !old || earlier ? v : old.first });
  });
  return [...map.values()];
}

export function Hero({ videos, onPlay }) {
  const items = titles(videos).slice(0, 5);
  const [index, setIndex] = useState(0);
  const i = index % items.length;
  const { first: v, series, count } = items[i];

  useEffect(() => {
    if (items.length < 2 || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = setTimeout(() => setIndex(i + 1), 8000);
    return () => clearTimeout(t);
  }, [i, items.length]);

  return <section className="cine">
    <img key={v.id} className="cine-bg" src={v.poster} alt=""/>
    <div key={`t-${v.id}`} className="cine-text">
      <em>{series ? "SERIES" : "FILM"}</em>
      <h1>{series || v.title}</h1>
      <b>{[v.year, series ? `${count} episodes` : v.category].filter(Boolean).join("  •  ")}</b>
      <p>{v.description || "Gather everyone and enjoy."}</p>
      <div><button className="play-btn" onClick={() => onPlay(v)}><Play size={22} fill="currentColor"/> Play</button>
        <button className="more-btn" onClick={() => onPlay(v)}><Info size={22}/> More info</button></div>
    </div>
    <div className="cine-thumbs">{items.map((t, n) => <button key={t.key} aria-label={t.series || t.first.title} aria-current={n === i} onClick={() => setIndex(n)}><img src={t.first.poster} alt=""/></button>)}</div>
  </section>;
}

function Row({ name, list, onPlay, ranked }) {
  const track = useRef(null);
  const move = way => track.current.scrollBy({ left: way * track.current.clientWidth * 0.8, behavior: "smooth" });
  return <section className={ranked ? "row ranked" : "row"}>
    <h2>{name}</h2>
    <button className="arrow left" aria-label="Scroll left" onClick={() => move(-1)}><ChevronLeft/></button>
    <div ref={track}>{list.map((t, n) => <button className="tile" key={t.key} onClick={() => onPlay(t.first)}>
      {ranked && <i>{n + 1}</i>}
      <span>{t.top && <u>TOP<br/>10</u>}{t.fresh && <s>NEW</s>}<img src={t.first.poster} alt="" loading="lazy"/>
        <span className="info"><strong>{t.series || t.first.title}</strong><small>{t.series ? `${t.count} episodes` : t.first.year}{t.likes ? ` • ${t.match}% liked` : ""}</small></span></span>
    </button>)}</div>
    <button className="arrow right" aria-label="Scroll right" onClick={() => move(1)}><ChevronRight/></button>
  </section>;
}

// One vote per account, so extra profiles can't inflate a score
export function tally(docs) {
  const by = {};
  docs.forEach(r => { by[r.uid] = (by[r.uid] || 0) + r.value; });
  const votes = Object.entries(by).filter(([, n]) => n);
  return { likers: votes.filter(([, n]) => n > 0).map(([u]) => u), dislikes: votes.filter(([, n]) => n < 0).length };
}

export function Rating({ videoId, user, profileId }) {
  const [docs, setDocs] = useState([]);
  useEffect(() => onSnapshot(collection(db, "videos", videoId, "ratings"), s => setDocs(s.docs.map(d => ({ id: d.id, ...d.data() }))), console.error), [videoId]);
  const id = `${user.uid}_${profileId}`;
  const mine = docs.find(d => d.id === id)?.value;
  const vote = value => (mine === value ? deleteDoc(doc(db, "videos", videoId, "ratings", id)) : setDoc(doc(db, "videos", videoId, "ratings", id), { uid: user.uid, value }))
    .catch(() => alert("Couldn't save your rating. Publish the new Firestore rules."));
  return <div className="rating">{[[1, ThumbsUp, "Like"], [-1, ThumbsDown, "Dislike"]].map(([value, Icon, label]) =>
    <button key={label} aria-label={label} aria-pressed={mine === value} onClick={() => vote(value)}><Icon size={18} fill={mine === value ? "currentColor" : "none"}/> {docs.filter(d => d.value === value).length}</button>)}</div>;
}

export function Rows({ videos, onPlay }) {
  const [ratings, setRatings] = useState({});
  useEffect(() => {
    const stops = videos.map(v => onSnapshot(collection(db, "videos", v.id, "ratings"),
      s => setRatings(old => ({ ...old, [v.id]: s.docs.map(d => d.data()) })), console.error));
    return () => stops.forEach(stop => stop());
  }, [videos]);

  const all = titles(videos).map(t => {
    const parts = videos.filter(v => t.series ? v.series?.toLowerCase() === t.key : v.id === t.key);
    const { likers, dislikes } = tally(parts.flatMap(v => ratings[v.id] || []));
    return { ...t, likes: likers.length + dislikes, score: likers.length - dislikes, match: Math.round(100 * likers.length / (likers.length + dislikes || 1)),
      fresh: parts.some(v => Date.now() - (v.createdAt?.toMillis?.() || 0) < 7 * 864e5) };
  });
  const top = all.filter(t => t.score > 0).sort((a, b) => b.score - a.score || b.match - a.match).slice(0, 10);
  const marked = all.map(t => ({ ...t, top: top.some(x => x.key === t.key) }));
  const rows = [["New & popular", marked.slice(0, 12)], ["TV shows", marked.filter(t => t.series)],
    ...[...new Set(videos.map(v => v.category))].map(c => [c, marked.filter(t => !t.series && t.first.category === c)])];
  return <div className="rows">
    {top.length > 0 && <Row name="Top 10 by ratings" list={top} onPlay={onPlay} ranked/>}
    {rows.filter(([, list]) => list.length).map(([name, list]) => <Row key={name} name={name} list={list} onPlay={onPlay}/>)}
  </div>;
}
