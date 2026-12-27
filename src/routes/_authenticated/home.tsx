import { createFileRoute } from "@tanstack/react-router";

import { ComingLater } from "@/components/coming-later";

export const Route = createFileRoute("/_authenticated/home")({
  head: () => ({
    meta: [{ title: "Home — ClientLoop AI" }, { name: "robots", content: "noindex" }],
  }),
  component: () => (
    <ComingLater
      title="Home"
      note="Your overdue and upcoming tasks will appear here in a later build step."
    />
  ),
});
