import FocusPanel from "@/components/admin/FocusPanel";
import { PageHeader } from "@/components/admin/ui";

export default function AdminFocusPage() {
  return (
    <>
      <PageHeader
        title="Site focus"
        subtitle="Show the whole site, only the DevOps side or only the data side. Nothing is deleted."
      />
      <FocusPanel full />
    </>
  );
}
