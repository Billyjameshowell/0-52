"use client";

import { useEffect, useEffectEvent, useMemo, useRef, useState } from "react";
import Link from "next/link";
import PhotoLightbox from "@/components/PhotoLightbox";
import { useUserPosts, type Post } from "@/lib/clientStore";
import { exportProfileGridPng } from "@/lib/exportGrid";
import { PhotoError, savePhoto } from "@/lib/savePhoto";
import { calculateStreak } from "@/lib/streak";
import { useOpenWeek } from "@/lib/useWeek";
import { ANY_WEEK_MODE, isOpen, type IsoWeek } from "@/lib/weekTime";
import { WEEKS_PER_YEAR, weekLabel, yearOpensOn } from "@/lib/weeks";

const WEEKS = Array.from({ length: WEEKS_PER_YEAR }, (_, i) => i + 1);

// Every frame looks alike. Only a frame that does something is a button.
function Tile({
  week,
  post,
  current,
  dropping,
  onView,
  onPick,
}: {
  week: number;
  post: Post | undefined;
  current: boolean;
  dropping: boolean;
  onView: (post: Post, from: HTMLElement) => void;
  onPick?: () => void;
}) {
  const label = weekLabel(week);
  const frame = `relative flex aspect-video w-full items-center justify-center overflow-hidden rounded-md border border-zinc-900 bg-zinc-100 text-xs font-semibold ${
    current ? "text-zinc-900 ring-1 ring-zinc-900" : "text-quiet"
  }`;

  if (!post && !onPick) return <div className={frame}>{label}</div>;

  const action = post ? `View week ${label}` : `Upload week ${label}`;
  return (
    <button
      type="button"
      onClick={(e) => (post ? onView(post, e.currentTarget) : onPick?.())}
      className={`${frame} group cursor-pointer transition-transform duration-100 active:scale-[0.97]`}
      title={action}
      aria-label={action}
    >
      {!post && dropping ? "Drop" : label}
      {post ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          key={post.thumbUrl}
          src={post.thumbUrl}
          alt=""
          draggable={false}
          onError={(e) => (e.currentTarget.hidden = true)}
          className="absolute inset-0 h-full w-full animate-develop object-cover transition-transform group-hover:scale-[1.02]"
        />
      ) : (
        <span className="absolute bottom-1 right-1 hidden rounded bg-black/70 px-1.5 py-0.5 text-[10px] font-normal text-white group-hover:block">
          Upload
        </span>
      )}
    </button>
  );
}

export default function ProfileClient({
  handle,
  canEdit,
  viewerHandle,
  serverWeek,
}: {
  handle: string;
  canEdit: boolean;
  viewerHandle: string | null;
  serverWeek: IsoWeek;
}) {
  const open = useOpenWeek(serverWeek);
  const yearComplete = open.week > WEEKS_PER_YEAR;
  const { ready, posts: allPosts, problem } = useUserPosts(handle);

  const [pastYear, setPastYear] = useState<number | null>(null);
  const year = pastYear ?? open.year;
  const isCurrentYear = year === open.year;
  const years = [...new Set([open.year, ...allPosts.map((p) => p.year)])].sort((a, b) => b - a);
  const posts = useMemo(
    () => allPosts.filter((p) => p.year === year).sort((a, b) => a.week - b.week),
    [allPosts, year],
  );
  const byWeek = new Map(posts.map((p) => [p.week, p]));
  const streak = isCurrentYear ? calculateStreak(allPosts, open) : 0;

  const [message, setMessage] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [copied, setCopied] = useState(false);
  const [dropping, setDropping] = useState(false);
  const [opened, setOpened] = useState<{ id: string; year: number; from: HTMLElement } | null>(null);

  const fileRef = useRef<HTMLInputElement>(null);
  const pickRef = useRef<{ slot: IsoWeek; seen: string | undefined } | null>(null);
  const frameRef = useRef<HTMLLIElement>(null);
  const [frameInView, setFrameInView] = useState(true);

  const canUpload = ready && canEdit && isCurrentYear && !yearComplete;

  const save = async (file: File, slot: IsoWeek, seen: string | undefined) => {
    setSaving(true);
    setMessage(null);
    try {
      await savePhoto({ handle, slot, file, seen });
      frameRef.current?.scrollIntoView({ block: "nearest" });
    } catch (error) {
      setMessage(error instanceof PhotoError ? error.message : "That didn’t work. Try the photo again.");
    } finally {
      setSaving(false);
    }
  };

  const pick = (week: number) => {
    if (saving || !canUpload) return;
    pickRef.current = { slot: { year, week }, seen: byWeek.get(week)?.updatedAt };
    fileRef.current?.click();
  };

  const onFile = (input: HTMLInputElement) => {
    const file = input.files?.[0];
    input.value = ""; // so the same file can be picked again
    if (file && pickRef.current) save(file, pickRef.current.slot, pickRef.current.seen);
  };

  // A dropped or pasted photo fills this week. It never replaces one, because that has to be asked for.
  const onGift = useEffectEvent((file: File) => {
    if (saving) return;
    if (byWeek.has(open.week)) {
      setMessage(`Week ${weekLabel(open.week)} already has a photo. Choose Replace to change it.`);
    } else {
      save(file, open, undefined);
    }
  });

  useEffect(() => {
    if (!canUpload) return;
    const onDrag = (e: DragEvent) => {
      if (!e.dataTransfer?.types.includes("Files")) return;
      e.preventDefault();
      setDropping(e.type === "dragover");
      const file = e.dataTransfer.files[0];
      if (e.type === "drop" && file) onGift(file);
    };
    const onDragLeave = (e: DragEvent) => {
      if (!e.relatedTarget) setDropping(false);
    };
    const onPaste = (e: ClipboardEvent) => {
      const file = e.clipboardData?.files[0];
      if (file) onGift(file);
    };
    window.addEventListener("dragover", onDrag);
    window.addEventListener("drop", onDrag);
    window.addEventListener("dragleave", onDragLeave);
    window.addEventListener("paste", onPaste);
    return () => {
      window.removeEventListener("dragover", onDrag);
      window.removeEventListener("drop", onDrag);
      window.removeEventListener("dragleave", onDragLeave);
      window.removeEventListener("paste", onPaste);
    };
  }, [canUpload]);

  useEffect(() => {
    if (!frameRef.current) return;
    const observer = new IntersectionObserver(([entry]) => setFrameInView(entry.isIntersecting));
    observer.observe(frameRef.current);
    return () => observer.disconnect();
  }, [open.week, isCurrentYear]);

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(timer);
  }, [copied]);

  const share = async () => {
    const url = `${window.location.origin}/u/${handle}`;
    setMessage(null);
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      setMessage(`This browser didn’t allow copying. The link is ${url}`);
    }
  };

  const exportGrid = async () => {
    if (exporting || !ready) return;
    setExporting(true);
    setMessage(null);
    try {
      await exportProfileGridPng({ handle, posts, year });
    } catch {
      setMessage("The image couldn’t be made. Try the download again.");
    } finally {
      setExporting(false);
    }
  };

  const thisWeek = weekLabel(open.week);
  const uploadLabel = saving
    ? "Saving…"
    : ANY_WEEK_MODE
      ? "Upload (any week)"
      : `${byWeek.has(open.week) ? "Replace" : "Upload"} week ${thisWeek}`;

  return (
    <div>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <div className="flex items-center gap-3">
            <h1 className="min-w-0 text-xl font-semibold wrap-anywhere">@{handle}</h1>
            {/* Year dropdown - only show if multiple years exist */}
            {years.length > 1 && (
              <select
                value={year}
                aria-label="Year"
                onChange={(e) => {
                  const picked = Number(e.target.value);
                  setPastYear(picked === open.year ? null : picked);
                }}
                className="-my-2 rounded-md border border-zinc-900 bg-white px-2 py-1 text-sm font-medium hover:bg-zinc-100 pointer-coarse:min-h-10 pointer-coarse:text-base"
              >
                {years.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            )}
          </div>
          <div className={`mt-1 flex items-center gap-3 text-xs text-zinc-500 ${ready ? "" : "invisible"}`}>
            <span title="Photos uploaded this year">{posts.length}/52 filled</span>
            {streak > 0 && (
              <span title="Current weekly streak">
                🔥 {streak} week{streak !== 1 ? "s" : ""}
              </span>
            )}
            {isCurrentYear && !frameInView && (
              <button
                type="button"
                onClick={() => frameRef.current?.scrollIntoView({ block: "center" })}
                className="-my-3 py-3 underline underline-offset-2"
              >
                This week ↓
              </button>
            )}
          </div>
          {!canEdit && viewerHandle && (
            <p className="mt-1 text-xs text-zinc-500 wrap-anywhere">Viewing as @{viewerHandle}.</p>
          )}
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <button type="button" onClick={share} className="btn btn-secondary min-w-17">
            <span aria-live="polite">{copied ? "Copied" : "Share"}</span>
          </button>
          <button
            type="button"
            onClick={exportGrid}
            aria-busy={exporting}
            className="btn btn-secondary px-2"
            title="Download PNG"
            aria-label="Download PNG"
          >
            <svg
              className={`h-5 w-5 ${exporting ? "animate-pulse" : ""}`}
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={2}
              aria-hidden
            >
              <path strokeLinecap="round" strokeLinejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
            </svg>
          </button>
          {!canEdit ? (
            <Link
              href={viewerHandle ? `/u/${viewerHandle}` : "/login"}
              prefetch
              className="btn btn-primary"
            >
              My profile
            </Link>
          ) : !isCurrentYear ? (
            <span className="text-xs text-zinc-500">Viewing {year}</span>
          ) : yearComplete ? (
            <span className="text-xs text-zinc-500">Year complete</span>
          ) : (
            <button
              type="button"
              onClick={() => pick(open.week)}
              aria-busy={saving}
              className="btn btn-primary min-w-33"
            >
              {uploadLabel}
            </button>
          )}
        </div>
      </div>

      {canEdit && (
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => onFile(e.currentTarget)}
        />
      )}

      {/* Fills the gap above the grid, so a one-line message moves nothing. */}
      <p role="status" className="min-h-6 py-1 text-xs wrap-anywhere">
        {message ?? problem}
      </p>

      <ol className="grid grid-cols-4 gap-1.5 sm:grid-cols-6 sm:gap-2 lg:grid-cols-8 lg:gap-2">
        {WEEKS.map((week) => {
          const current = isCurrentYear && week === open.week;
          return (
            <li key={week} ref={current ? frameRef : null} className="scroll-mt-20 scroll-mb-6">
              <Tile
                week={week}
                post={byWeek.get(week)}
                current={current}
                dropping={current && dropping}
                onView={(post, from) => setOpened({ id: post.id, year, from })}
                onPick={canUpload && isOpen({ year, week }, open) ? () => pick(week) : undefined}
              />
            </li>
          );
        })}
      </ol>

      {opened && (
        <PhotoLightbox
          posts={allPosts.filter((p) => p.year === opened.year).sort((a, b) => a.week - b.week)}
          opened={opened}
          replace={{
            label: saving ? "Saving…" : "Replace",
            allowed: (post) => canUpload && isOpen(post, open),
            onClick: (post) => pick(post.week),
          }}
          message={message}
          onClose={() => setOpened(null)}
        />
      )}

      {canEdit && (
        <div className="mt-6 rounded-xl border border-zinc-200 bg-white p-4 text-sm text-zinc-700">
          {yearComplete ? (
            <div>
              {open.year} is complete. {open.year + 1} opens on{" "}
              <span className="font-medium text-zinc-900">{yearOpensOn(open.year + 1)} at 12pm ET</span>.
            </div>
          ) : (
            <>
              <div className="font-medium text-zinc-900">Upload rules</div>
              <div className="mt-1 space-y-1">
                <div>• Photos are center-cropped to 16:9 (landscape).</div>
                {ANY_WEEK_MODE ? (
                  <div>
                    • <span className="font-medium text-zinc-900">Any-week mode is ON</span> (for testing grids). Click any week.
                  </div>
                ) : (
                  <>
                    <div>
                      • This week&apos;s slot is <span className="font-medium text-zinc-900">{thisWeek}</span>.
                    </div>
                    <div>
                      • You can swap your photo until <span className="font-medium text-zinc-900">Monday 12pm ET</span>. After that, it&apos;s saved forever.
                    </div>
                  </>
                )}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
