import { createFileRoute } from "@tanstack/react-router";

import { ComingLater } from "@/components/coming-later";

export const Route = createFileRoute("/_authenticated/settings")({
  head: () => ({
    meta: [{ title: "Settings — ClientLoop AI" }, { name: "robots", content: "noindex" }],
  }),
  component: () => (
    <ComingLater
      title="Settings"
      note="Your name, plan and usage will appear here in a later build step."
    />
  ),
});
