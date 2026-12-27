import React, { useEffect, useState } from "react";
import { Play, Info } from "lucide-react";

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
  const [paused, setPaused] = useState(false);
  const i = index % items.length;
  const { first: v, series, count } = items[i];

  useEffect(() => {
    if (paused || items.length < 2 || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = setTimeout(() => setIndex(i + 1), 6000);
    return () => clearTimeout(t);
  }, [i, paused, items.length]);

  return <section className="spot" onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}>
    <div key={v.id} className="spot-bg" style={{ backgroundImage: `url("${v.poster}")` }}/>
    <div key={`text-${v.id}`} className="spot-text">
      <em>{i === 0 ? "Just added" : "Recently added"} · {series ? `${count} episodes` : v.category}</em>
      <h1>{series || v.title}</h1>
      <p>{v.description || "Gather everyone and enjoy."}</p>
      <div><button className="play-btn" onClick={() => onPlay(v)}><Play size={18} fill="currentColor"/> Play</button>
        <button className="more-btn" onClick={() => onPlay(v)}><Info size={18}/> Details</button></div>
    </div>
    <img key={`art-${v.id}`} className="spot-art" src={v.poster} alt=""/>
    <div className="spot-nav">{items.map((t, n) => <button key={t.key} aria-current={n === i} onClick={() => setIndex(n)}>{t.series || t.first.title}</button>)}</div>
  </section>;
}

export function Rows({ videos, onPlay }) {
  const all = titles(videos);
  const rows = [["Latest uploads", all.slice(0, 12)], ["Web series", all.filter(t => t.series)],
    ...[...new Set(videos.map(v => v.category))].map(c => [c, all.filter(t => !t.series && t.first.category === c)])];
  return rows.filter(([, list]) => list.length).map(([name, list]) => <section className="row" key={name}>
    <h2>{name}</h2>
    <div>{list.map(t => <button key={t.key} onClick={() => onPlay(t.first)}>
      <img src={t.first.poster} alt="" loading="lazy"/><strong>{t.series || t.first.title}</strong>
      <small>{t.series ? `${t.count} episodes` : t.first.year}</small></button>)}</div>
  </section>);
}
