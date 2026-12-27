import { createFileRoute } from "@tanstack/react-router";

import { ComingLater } from "@/components/coming-later";

export const Route = createFileRoute("/_authenticated/meetings/$meetingId")({
  head: () => ({
    meta: [{ title: "Meeting — ClientLoop AI" }, { name: "robots", content: "noindex" }],
  }),
  component: () => (
    <ComingLater title="Meeting" note="The meeting page will be added in a later build step." />
  ),
});
