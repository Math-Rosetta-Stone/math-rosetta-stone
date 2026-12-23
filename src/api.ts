import type { Progress, Round, Term } from "../shared/types.ts";

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch("/api" + path, init);
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(body.error ?? `Request failed (${response.status}).`);
  return body as T;
}

export const loadTerms = () => request<Term[]>("/terms");
export const loadProgress = () => request<Progress>("/progress");

const post = <T>(path: string, body: unknown) =>
  request<T>(path, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });

export const signUp = (username: string, password: string) =>
  post<Progress>("/signup", { username, password });
export const logIn = (username: string, password: string) =>
  post<Progress>("/login", { username, password });
export async function logOut() {
  const response = await fetch("/api/logout", { method: "POST" });
  if (!response.ok) throw new Error("Could not log out. Please try again.");
}

// The server ignores a repeated round ID, so retrying after a lost response is safe.
export async function saveRound(round: Round, attempts = 3): Promise<Progress> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await request<Progress>("/rounds", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(round),
      });
    } catch (error) {
      if (!(error instanceof TypeError) || attempt >= attempts) throw error;
      await new Promise((resolve) => setTimeout(resolve, 500 * attempt));
    }
  }
}

// crypto.randomUUID only exists on HTTPS and localhost.
export function roundId() {
  if (crypto.randomUUID) return crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = [...b].map((x) => x.toString(16).padStart(2, "0")).join("");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}
