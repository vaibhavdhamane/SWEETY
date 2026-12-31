import { useState, useEffect } from "react";
import { Routes, Route, Navigate, Link } from "react-router-dom";
import { Activity, ArrowRight, Eye, EyeOff } from "lucide-react";
import { api } from "./api.js";

export function Brand() {
  return (
    <strong className="brand">
      <span>
        <Activity size={25} />
      </span>
      SWEETY
    </strong>
  );
}
export function Note() {
  return <footer>For personal tracking only, not medical advice.</footer>;
}
function Auth({ register, setUser }) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [visible, show] = useState(false);
  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const data = Object.fromEntries(new FormData(event.currentTarget));
      const result = await api(
        register ? "auth/register" : "auth/login",
        "POST",
        data,
      );
      setUser(result.user);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="auth">
      <aside>
        <Brand />
        <div>
          <h1>
            Small habits.
            <br />A clearer picture.
          </h1>
          <p>Track your glucose, one reading at a time.</p>
        </div>
      </aside>
      <section>
        <form onSubmit={submit}>
          <div className="mobile">
            <Brand />
          </div>
          <h1>{register ? "Create your account" : "Welcome back"}</h1>
          <p>
            {register
              ? "Start keeping a personal glucose log."
              : "Sign in to your SWEETY account."}
          </p>
          {register && (
            <label>
              Full name
              <input
                name="name"
                autoComplete="name"
                required
                maxLength={80}
                pattern=".*\S.*"
              />
            </label>
          )}
          <label>
            Email address
            <input
              name="email"
              autoComplete="email"
              type="email"
              required
              placeholder="you@example.com"
            />
          </label>
          <label>
            Password
            <div className="password">
              <input
                name="password"
                autoComplete={register ? "new-password" : "current-password"}
                type={visible ? "text" : "password"}
                required
                minLength={register ? 8 : 1}
                placeholder={
                  register ? "At least 8 characters" : "Enter your password"
                }
              />
              <button
                type="button"
                aria-label={visible ? "Hide password" : "Show password"}
                onClick={() => show(!visible)}
              >
                {visible ? <EyeOff /> : <Eye />}
              </button>
            </div>
          </label>
          {error && <p role="alert">{error}</p>}
          <button className="primary" disabled={busy}>
            {busy ? "Please wait…" : register ? "Create account" : "Sign in"}{" "}
            <ArrowRight />
          </button>
          <center>
            {register ? "Already have an account?" : "New to SWEETY?"}{" "}
            <Link to={register ? "/login" : "/register"}>
              {register ? "Sign in" : "Create account"}
            </Link>
          </center>
        </form>
        <Note />
      </section>
    </main>
  );
}
function Account({ user, logout }) {
  const [error, setError] = useState("");
  async function signOut() {
    try {
      await api("auth/logout", "POST");
      logout();
    } catch (err) {
      setError(err.message);
    }
  }
  return (
    <main className="wrap">
      <Brand />
      <h1>Welcome, {user.name}</h1>
      <button onClick={signOut}>Sign out</button>
      {error && <p role="alert">{error}</p>}
      <Note />
    </main>
  );
}
export default function App() {
  const [user, setUser] = useState(undefined);
  const [error, setError] = useState("");
  useEffect(() => {
    const expire = () => setUser(null);
    window.addEventListener("expired", expire);
    api("auth/me")
      .then((data) => setUser(data.user))
      .catch((e) => (e.status === 401 ? expire() : setError(e.message)));
    return () => window.removeEventListener("expired", expire);
  }, []);
  if (error)
    return (
      <center role="alert">
        {error}
        <button onClick={() => location.reload()}>Retry</button>
      </center>
    );
  if (user === undefined) return <center role="status">Loading…</center>;
  return (
    <Routes>
      {user ? (
        <Route
          path="/"
          element={<Account user={user} logout={() => setUser(null)} />}
        />
      ) : (
        <>
          <Route
            path="/login"
            element={<Auth key="login" setUser={setUser} />}
          />
          <Route
            path="/register"
            element={<Auth key="register" register setUser={setUser} />}
          />
        </>
      )}
      <Route
        path="*"
        element={<Navigate replace to={user ? "/" : "/login"} />}
      />
    </Routes>
  );
}
