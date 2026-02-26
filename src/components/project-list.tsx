"use client";

import Link from "next/link";
import { useMutation, useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";
import { FormEvent, useState } from "react";

export function ProjectList() {
  const projects = useQuery(api.projects.list);
  const create = useMutation(api.projects.create);
  const [name, setName] = useState("");
  const [creating, setCreating] = useState(false);

  async function onCreate(e: FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    setCreating(true);
    try {
      await create({ name: name.trim(), defaultLocale: "en" });
      setName("");
    } finally {
      setCreating(false);
    }
  }

  return (
    <div className="grid">
      <div className="card">
        <h2 style={{ marginTop: 0 }}>Create Project</h2>
        <form className="stack" onSubmit={onCreate}>
          <input placeholder="Summer launch screenshots" value={name} onChange={(e) => setName(e.target.value)} />
          <button className="primary" type="submit" disabled={creating}>
            {creating ? "Creating..." : "Create"}
          </button>
        </form>
      </div>

      <div className="card">
        <h2 style={{ marginTop: 0 }}>Projects</h2>
        {!projects ? <p className="small">Loading...</p> : null}
        {projects && projects.length === 0 ? <p className="small">No projects yet.</p> : null}
        <div className="grid">
          {projects?.map((project) => (
            <Link key={project._id} className="card" href={`/projects/${project._id}`}>
              <strong>{project.name}</strong>
              <div className="small">Updated {new Date(project.updatedAt).toLocaleString()}</div>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
