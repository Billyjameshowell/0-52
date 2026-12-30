"use client";

import { useLayoutEffect, useRef, useState, type KeyboardEvent, type MouseEvent } from "react";
import Photo from "@/components/Photo";
import type { Post } from "@/lib/clientStore";
import { weekLabel, getWeekDateRange, formatDateRange } from "@/lib/weeks";

function Chevron({ label, path, disabled, onClick }: { label: string; path: string; disabled: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      aria-disabled={disabled}
      className="pointer-events-auto rounded-full p-2 text-white/70 transition-transform duration-100 hover:text-white active:scale-90 aria-disabled:opacity-20"
    >
      <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden>
        <path strokeLinecap="round" strokeLinejoin="round" d={path} />
      </svg>
    </button>
  );
}

/**
 * A modal strip of photos. Swiping is the browser's own scrolling, and only the photo
 * in view and its two neighbours are loaded.
 */
export default function PhotoLightbox({
  posts: latest,
  opened,
  showHandle = false,
  replace,
  message,
  onClose,
}: {
  posts: Post[];
  opened: { id: string; from: HTMLElement };
  showHandle?: boolean;
  replace?: { label: string; allowed: (post: Post) => boolean; onClick: (post: Post) => void };
  message?: string | null;
  onClose: () => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const stripRef = useRef<HTMLDivElement>(null);
  // The strip keeps the order it opened with, so a photo added in another tab moves nothing.
  const [order] = useState(() => latest.map((p) => p.id));
  const posts = order.flatMap((id) => latest.find((p) => p.id === id) ?? []);
  const [index, setIndex] = useState(() => order.indexOf(opened.id));
  const post = posts[index];

  useLayoutEffect(() => {
    const dialog = dialogRef.current!;
    const strip = stripRef.current!;
    if (dialog.open) return;
    dialog.showModal();
    strip.scrollLeft = index * strip.clientWidth;

    // The photo grows out of the frame that was pressed.
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const photo = strip.children[index].firstElementChild!;
    const from = opened.from.getBoundingClientRect();
    const to = photo.getBoundingClientRect();
    const start = `translate(${from.x - to.x}px, ${from.y - to.y}px) scale(${from.width / to.width})`;
    photo.animate(
      { transform: [start, "none"], transformOrigin: ["0 0", "0 0"] },
      { duration: 180, easing: "cubic-bezier(0.2, 0, 0, 1)" },
    );
  }, [index, opened]);

  const position = () => {
    const strip = stripRef.current!;
    return Math.round(strip.scrollLeft / strip.clientWidth);
  };

  const move = (step: number) => {
    const strip = stripRef.current!;
    strip.scrollTo({ left: (position() + step) * strip.clientWidth, behavior: "instant" });
  };

  const onKeyDown = (e: KeyboardEvent) => {
    const step = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (!step) return;
    e.preventDefault();
    move(step);
  };

  const onClick = (e: MouseEvent) => {
    if (!(e.target as Element).closest("button, [data-photo]")) dialogRef.current?.close();
  };

  const { start, end } = getWeekDateRange(post.year, post.week);
  const title = `Week ${weekLabel(post.week)}`;

  return (
    <dialog
      ref={dialogRef}
      aria-label={title}
      onClose={onClose}
      onClick={onClick}
      onKeyDown={onKeyDown}
      className="m-0 h-dvh max-h-none w-screen max-w-none overflow-hidden bg-transparent text-white backdrop:animate-develop backdrop:bg-black/95"
    >
      <button
        type="button"
        onClick={() => dialogRef.current?.close()}
        className="absolute right-4 top-4 z-10 rounded-full bg-white/10 p-2 transition-transform duration-100 hover:bg-white/20 active:scale-90"
        aria-label="Close"
      >
        <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden>
          <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
        </svg>
      </button>

      <div
        ref={stripRef}
        tabIndex={-1}
        onScroll={() => setIndex(position())}
        className="flex h-full snap-x snap-mandatory overflow-x-auto overflow-y-hidden overscroll-contain outline-none [scrollbar-width:none]"
      >
        {posts.map((p, i) => (
          <div
            key={p.id}
            aria-hidden={i !== index}
            className="flex w-full shrink-0 snap-center snap-always items-center justify-center pb-17"
          >
            {Math.abs(i - index) <= 1 && (
              <Photo post={p} alt={`Week ${weekLabel(p.week)}`} className="photo-size shrink-0 rounded-lg" />
            )}
          </div>
        ))}
      </div>

      {/* Laid out like a slide, so the caption sits right under the photo and stays put. */}
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
        <div className="photo-size shrink-0" />
        <div className="mt-4 flex h-13 items-center gap-1">
          {posts.length > 1 && (
            <Chevron label="Previous photo" path="M15 19l-7-7 7-7" disabled={index === 0} onClick={() => move(-1)} />
          )}
          <div className="h-13 w-64 text-center" aria-live="polite">
            <div className="truncate text-lg font-semibold">
              {title}
              {showHandle && ` · @${post.handle}`}
            </div>
            <div className="mt-1 text-sm text-white/70">
              {formatDateRange(start, end)}
              {replace?.allowed(post) && (
                <>
                  {" · "}
                  <button
                    type="button"
                    onClick={() => replace.onClick(post)}
                    className="pointer-events-auto -my-2.5 py-2.5 underline underline-offset-2 hover:text-white"
                  >
                    {replace.label}
                  </button>
                </>
              )}
            </div>
            {(message ?? post.caption) && (
              <div className="mt-1 text-sm text-white/70">{message ?? post.caption}</div>
            )}
          </div>
          {posts.length > 1 && (
            <Chevron
              label="Next photo"
              path="M9 5l7 7-7 7"
              disabled={index === posts.length - 1}
              onClick={() => move(1)}
            />
          )}
        </div>
      </div>
    </dialog>
  );
}
