"use client";

import { CLOCK_COOKIE } from "@/lib/clock";
import { FIXTURES } from "@/lib/fixtures";

function changeClock(instant: string) {
  document.cookie = `${CLOCK_COOKIE}=${instant}; Path=/; SameSite=Lax${instant ? "" : "; Max-Age=0"}`;
  location.reload();
}

export default function SandboxControls({ instant }: { instant: string }) {
  return (
    <details className="mx-auto max-w-5xl border-t border-zinc-200 px-4 py-1 text-xs">
      <summary className="cursor-pointer font-mono">Sandbox · {instant.slice(0, 16).replace("T", " ")} UTC</summary>
      <div className="flex flex-wrap items-center gap-3 py-2">
        <form className="flex flex-wrap items-center gap-2" onSubmit={(event) => {
          event.preventDefault();
          const value = new FormData(event.currentTarget).get("instant");
          changeClock(new Date(value + "Z").toISOString());
        }}>
          <input type="datetime-local" aria-label="Sandbox time (UTC)" name="instant" required
            defaultValue={instant.slice(0, 16)} className="rounded border p-1" />
          <button className="underline">Set UTC</button>
          <button type="button" className="underline" onClick={() => changeClock("")}>Use server time</button>
        </form>
        <label>Replace sandbox photos{" "}
          <select className="rounded border p-1" defaultValue="" onChange={(event) => {
            const url = new URL(location.href);
            url.searchParams.set("fixture", event.target.value);
            location.assign(url);
          }}>
            <option value="" disabled>Choose fixture</option>
            {FIXTURES.map((name) => <option key={name}>{name}</option>)}
          </select>
        </label>
      </div>
    </details>
  );
}
