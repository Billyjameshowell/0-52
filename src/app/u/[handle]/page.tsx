import { serverNow } from "@/lib/serverClock";
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { getServerUser, normalizeHandle } from "@/lib/auth";
import { getOpenWeek } from "@/lib/weekTime";
import ProfileClient from "./profile-client";

type Props = { params: Promise<{ handle: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { handle } = await params;
  return { title: `@${normalizeHandle(decodeURIComponent(handle))}` };
}

export default async function ProfilePage({ params }: Props) {
  const { handle: requested } = await params;
  const handle = normalizeHandle(decodeURIComponent(requested));
  if (!handle) notFound();
  if (handle !== requested) redirect(`/u/${handle}`);

  const viewer = await getServerUser();

  return (
    <ProfileClient
      key={handle}
      handle={handle}
      canEdit={viewer?.handle === handle}
      viewerHandle={viewer?.handle ?? null}
      serverWeek={getOpenWeek(await serverNow())}
    />
  );
}
