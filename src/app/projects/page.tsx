import ProjectsList from "@/components/ProjectsList";
import { guardPage } from "@/lib/focus";

export const dynamic = "force-dynamic";

export default async function ProjectsPage() {
  await guardPage("/projects");
  return <ProjectsList />;
}
