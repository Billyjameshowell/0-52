import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import PostForm from "@/components/PostForm";
import { devLoginHandleFromEnv, getServerUser } from "@/lib/auth";

export const metadata: Metadata = { title: "Login" };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const user = await getServerUser();
  if (user) redirect(`/u/${user.handle}`);

  const dev = devLoginHandleFromEnv();
  const { error } = await searchParams;
  return (
    <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-6">
      <h1 className="text-2xl font-semibold tracking-tight">0/52</h1>
      <p className="mt-2 text-sm text-zinc-600">
        {dev
          ? "DEV_LOGIN is enabled; you should already be logged in."
          : "Dev login (no passwords). Pick a handle to continue."}
      </p>

      {!dev && (
        <PostForm
          className="mt-6 space-y-3"
          action="/api/auth/login"
          submit="Continue"
          submitClassName="btn btn-primary w-full text-base disabled:opacity-60"
        >
          <label className="block">
            <span className="text-sm font-medium">Handle</span>
            <input
              name="handle"
              required
              autoComplete="username"
              autoCapitalize="none"
              spellCheck={false}
              placeholder="user52"
              aria-invalid={!!error}
              aria-describedby={error ? "handle-error" : undefined}
              className="mt-1 w-full rounded-lg border border-zinc-900 bg-white px-3 py-2 placeholder:text-zinc-500"
            />
          </label>
          {error && (
            <p id="handle-error" className="text-sm">
              Use letters, numbers, dashes or underscores.
            </p>
          )}
        </PostForm>
      )}

      <div className="mt-8 text-sm">
        <Link className="-my-2.5 inline-block py-2.5 underline" href="/feed">
          Continue without logging in
        </Link>
      </div>
    </div>
  );
}
