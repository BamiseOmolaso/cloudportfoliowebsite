import HistoryList from "@/components/admin/HistoryList";
import { PLACES } from "@/content/history";

export default async function AdminHistoryPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  const { page = "" } = await searchParams;
  return (
    <HistoryList
      pages={PLACES}
      initial={PLACES.some((p) => p.id === page) ? page : ""}
    />
  );
}
