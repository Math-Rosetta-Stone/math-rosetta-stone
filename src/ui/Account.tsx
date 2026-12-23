import { LogOut } from "lucide-react";
import { useState } from "react";
import type { Progress } from "../../shared/types.ts";
import { logIn, logOut, signUp } from "../api.ts";

interface Props {
  progress: Progress | null;
  onChange: (progress: Progress | null) => void;
}

export function Account({ progress, onChange }: Props) {
  const outOfRounds = progress?.guestRoundsLeft === 0;
  const [chosen, setMode] = useState<"login" | "signup" | null>(null);
  const mode = chosen ?? (outOfRounds ? "signup" : "login");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  if (progress?.user) {
    return (
      <section className="card account">
        <h2>Signed in as {progress.user.username}</h2>
        <p className="muted">
          Level {progress.level} · {progress.mastered.length} terms mastered. Your progress is saved
          to your account, so you can continue on any device.
        </p>
        <button
          className="ghost"
          onClick={async () => {
            await logOut();
            onChange(null);
          }}
        >
          <LogOut size={16} /> Log out
        </button>
      </section>
    );
  }

  async function submit() {
    setBusy(true);
    setError("");
    try {
      onChange(await (mode === "login" ? logIn : signUp)(username.trim(), password));
      location.hash = "#/";
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="card account">
      {outOfRounds && (
        <p>
          <strong>You have played all your free rounds.</strong> Create a free account to keep
          playing. Your progress so far is kept.
        </p>
      )}
      <div className="tabs" role="tablist">
        {(["login", "signup"] as const).map((m) => (
          <button
            key={m}
            role="tab"
            aria-selected={mode === m}
            className={mode === m ? "chip on" : "chip"}
            onClick={() => {
              setMode(m);
              setError("");
            }}
          >
            {m === "login" ? "Log in" : "Sign up"}
          </button>
        ))}
      </div>
      <form
        className="typed"
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        <label>
          <span>Username</span>
          <input
            autoComplete="username"
            autoCapitalize="off"
            spellCheck={false}
            required
            minLength={3}
            maxLength={32}
            pattern="[A-Za-z0-9_.\-]+"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
          />
        </label>
        <label>
          <span>Password</span>
          <input
            type="password"
            autoComplete={mode === "login" ? "current-password" : "new-password"}
            required
            minLength={8}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </label>
        <p className="hint">
          {mode === "signup"
            ? "3-32 letters, numbers, dots, dashes or underscores. Password of 8+ characters. What you've played as a guest is kept."
            : "Anything you played as a guest on this device is added to your account."}
        </p>
        {error && <p className="feedback wrong">{error}</p>}
        <button className="primary" disabled={busy}>
          {mode === "login" ? "Log in" : "Create account"}
        </button>
      </form>
    </section>
  );
}
