import React, { useEffect, useState } from "react";
import { onAuthStateChanged, signInWithEmailAndPassword, createUserWithEmailAndPassword } from "firebase/auth";
import { auth, firebaseReady, ADMIN_UID } from "./firebase";
import Profiles from "./Profiles";
import { Logo } from "./Home";

const shots = ["1478720568477-152d9b164e26","1489599849927-2ee91cede3ba","1500530855697-b586d89ba3ee","1536440136628-849c177e76a1","1517604931442-7e0c8ed2963c"];

const messages = {
  "auth/email-already-in-use": "This email already has an account. Sign in instead.",
  "auth/weak-password": "Use a password with at least 6 characters.",
  "auth/invalid-credential": "Wrong email or password.",
  "auth/operation-not-allowed": "Enable Email/Password in Firebase Authentication.",
  "auth/admin-restricted-operation": "Sign-up is turned off in Firebase settings."
};

export default function Auth() {
  const [user, setUser] = useState(undefined);
  const [isNew, setIsNew] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [show, setShow] = useState(false);

  useEffect(() => {
    if (!firebaseReady) return;
    return onAuthStateChanged(auth, u => { setUser(u); setPassword(""); });
  }, []);

  async function submit(e) {
    e.preventDefault(); setError(""); setBusy(true);
    try {
      const action = isNew ? createUserWithEmailAndPassword : signInWithEmailAndPassword;
      await action(auth, email.trim(), password);
    } catch (err) { setError(messages[err.code] || "Something went wrong. Try again."); }
    finally { setBusy(false); }
  }

  if (!firebaseReady) return <main className="gate"><p>Add your Firebase config to .env, then restart the app.</p></main>;
  if (user === undefined) return <main className="gate"><p>Loading…</p></main>;
  if (user) return <Profiles key={user.uid} user={user} isAdmin={user.uid === ADMIN_UID} />;

  const pick = signup => { setIsNew(signup); setError(""); };
  return <main className="auth">
    <div className="wall" aria-hidden="true">{[0,1,2,3,4,5].map(c => <div className="col" key={c}>
      {[0,1,2,3,4,5,6,7].map(i => <i key={i} style={{ backgroundImage: `url(https://images.unsplash.com/photo-${shots[(c + i % 4) % shots.length]}?w=400&q=70)` }}/>)}
    </div>)}</div>
    <div className="brand"><Logo size={40}/> SHRED<span>ONE</span></div>
    <form className="card" onSubmit={submit}>
      <h1>{isNew ? "Join the movie night" : "Welcome back"}</h1>
      <p className="sub">{isNew ? "Create an account to watch and share videos." : "Sign in and press play."}</p>
      <div className="tabs">
        <button type="button" aria-pressed={!isNew} disabled={busy} onClick={() => pick(false)}>Sign in</button>
        <button type="button" aria-pressed={isNew} disabled={busy} onClick={() => pick(true)}>Sign up</button>
      </div>
      <label>Email<input type="email" required autoComplete="email" placeholder="you@example.com" value={email} onChange={e => setEmail(e.target.value)} /></label>
      <label>Password<span className="pass">
        <input type={show ? "text" : "password"} required minLength={6} autoComplete={isNew ? "new-password" : "current-password"} placeholder="At least 6 characters" value={password} onChange={e => setPassword(e.target.value)} />
        <button type="button" onClick={() => setShow(!show)}>{show ? "Hide" : "Show"}</button>
      </span></label>
      {error && <p role="alert">{error}</p>}
      <button className="go" disabled={busy}>{busy ? "Please wait…" : isNew ? "Create account" : "Sign in"}</button>
    </form>
  </main>;
}
