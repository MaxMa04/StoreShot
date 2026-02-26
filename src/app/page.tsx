import { ProjectList } from "@/components/project-list";

export default function HomePage() {
  return (
    <main>
      <div className="stack" style={{ justifyContent: "space-between", marginBottom: 12 }}>
        <h1 style={{ margin: 0 }}>StoreShot</h1>
        <form action="/api/logout" method="post">
          <button className="secondary" type="submit">
            Sign out
          </button>
        </form>
      </div>
      <ProjectList />
    </main>
  );
}
