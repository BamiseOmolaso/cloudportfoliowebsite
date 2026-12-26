"use client";

import { useRouter } from "next/navigation";
import { startTransition, useEffect } from "react";
import SomethingWrong from "@/components/portfolio/SomethingWrong";

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const router = useRouter();
  useEffect(() => {
    console.error(error);
  }, [error]);
  // `reset` alone draws the same failed answer again; refresh asks the server for a new one.
  const retry = () =>
    startTransition(() => {
      router.refresh();
      reset();
    });
  return <SomethingWrong onRetry={retry} />;
}
