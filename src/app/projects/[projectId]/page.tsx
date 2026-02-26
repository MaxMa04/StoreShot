import { ProjectEditor } from "@/components/project-editor";
import { Id } from "../../../../convex/_generated/dataModel";

export default async function ProjectPage({ params }: { params: Promise<{ projectId: string }> }) {
  const { projectId } = await params;
  return (
    <main>
      <ProjectEditor projectId={projectId as Id<"projects">} />
    </main>
  );
}
