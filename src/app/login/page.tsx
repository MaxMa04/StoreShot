"use client";

import { FormEvent, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";

export default function LoginPage() {
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const router = useRouter();
  const params = useSearchParams();

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    const result = await fetch("/api/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password })
    });

    if (!result.ok) {
      const data = (await result.json()) as { error?: string };
      setError(data.error ?? "Login failed");
      setLoading(false);
      return;
    }

    const next = params.get("next") ?? "/";
    router.push(next);
    router.refresh();
  }

  return (
    <main style={{ maxWidth: 440, marginTop: 60 }}>
      <div className="card">
        <h1 style={{ marginTop: 0 }}>StoreShot Login</h1>
        <p className="small">Internal MVP gate. Replace with SSO/OIDC before production rollout.</p>
        <form onSubmit={onSubmit} className="grid">
          <label>
            Password
            <input
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </label>
          {error ? <p style={{ color: "#b50000", margin: 0 }}>{error}</p> : null}
          <button className="primary" type="submit" disabled={loading}>
            {loading ? "Checking..." : "Sign in"}
          </button>
        </form>
      </div>
    </main>
  );
}
