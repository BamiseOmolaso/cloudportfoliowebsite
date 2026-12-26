import HistoryList from "@/components/admin/HistoryList";
import { EDITABLE_PAGES } from "@/content/editable";

export default async function AdminHistoryPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  const { page = "" } = await searchParams;
  const pages = EDITABLE_PAGES.map(({ id, title }) => ({ id, title }));
  return (
    <HistoryList
      pages={pages}
      initial={pages.some((p) => p.id === page) ? page : ""}
    />
  );
}
