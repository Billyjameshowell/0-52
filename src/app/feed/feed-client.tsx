"use client";

import Link from "next/link";
import { useState } from "react";
import Photo from "@/components/Photo";
import PhotoLightbox from "@/components/PhotoLightbox";
import { useLibrary, type Post } from "@/lib/clientStore";
import { weekLabel } from "@/lib/weeks";

function Card({ post, onView }: { post: Post; onView: (from: HTMLElement) => void }) {
  const label = `@${post.handle} week ${weekLabel(post.week)}`;

  return (
    <article className="overflow-hidden rounded-xl border border-zinc-200 bg-white has-[button:focus-visible]:outline-2 has-[button:focus-visible]:outline-offset-2">
      <button
        type="button"
        onClick={(e) => onView(e.currentTarget)}
        aria-label={`View ${label}`}
        className="block w-full cursor-pointer outline-none transition-transform duration-100 active:scale-[0.99]"
      >
        <Photo post={post} alt={label} loading="lazy" className="aspect-video w-full bg-zinc-100" />
      </button>
      <div className="flex items-center justify-between gap-3 px-4 py-3">
        <div className="flex min-w-0 text-sm">
          <Link
            className="-mx-1 -my-2.5 min-w-10 truncate px-1 py-2.5 font-medium hover:underline"
            href={`/u/${post.handle}`}
          >
            @{post.handle}
          </Link>
          <span className="ml-2 text-zinc-400">·</span>
          <span className="ml-2 shrink-0 text-zinc-500">wk {weekLabel(post.week)}</span>
        </div>
        <time dateTime={post.updatedAt} className="shrink-0 text-xs text-quiet">
          {new Date(post.updatedAt).toLocaleDateString()}
        </time>
      </div>
    </article>
  );
}

export default function FeedClient() {
  const { ready, posts, problem } = useLibrary();
  const [opened, setOpened] = useState<{ id: string; from: HTMLElement } | null>(null);

  if (!ready) return null;

  return (
    <>
      {problem && <p className="text-sm">{problem}</p>}

      {posts.length === 0 && !problem && (
        <div className="rounded-xl border border-dashed border-zinc-900 bg-white p-6 text-sm">
          No posts yet. Go to your profile and upload a week.
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        {posts.map((p) => (
          <Card key={p.id} post={p} onView={(from) => setOpened({ id: p.id, from })} />
        ))}
      </div>

      {opened && <PhotoLightbox posts={posts} opened={opened} showHandle onClose={() => setOpened(null)} />}
    </>
  );
}
