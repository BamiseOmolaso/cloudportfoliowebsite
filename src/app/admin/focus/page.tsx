import FocusPanel from "@/components/admin/FocusPanel";
import Link from "next/link";
import { PageHeader, button } from "@/components/admin/ui";

export default function AdminFocusPage() {
  return (
    <>
      <PageHeader
        title="Site focus"
        subtitle="Show the whole site, only the DevOps side or only the data side. Nothing is deleted."
        actions={
          <Link
            href="/admin/history?page=focus"
            className={button("secondary")}
          >
            History
          </Link>
        }
      />
      <FocusPanel full />
    </>
  );
}
