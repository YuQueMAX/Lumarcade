import { createFileRoute, useRouter } from "@tanstack/react-router";
import React, { useCallback } from "react";
import { ReelsFeed } from "../../components/reels/ReelsFeed";

export const Route = createFileRoute("/_protected/reels")({
  component: ReelsPage,
});

function ReelsPage() {
  const router = useRouter();
  const handleBack = useCallback(() => {
    if (window.history.length > 1) {
      router.history.back();
    } else {
      void router.navigate({ to: "/videos" });
    }
  }, [router]);

  return <ReelsFeed onBack={handleBack} />;
}
