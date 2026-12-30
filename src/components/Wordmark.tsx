"use client";

import Link from "next/link";
import { useWordmarkWeek } from "@/lib/useWeek";

export default function Wordmark({ week }: { week: number }) {
  return (
    <Link href="/feed" prefetch className="-ml-2 flex h-10 items-center pl-2 font-bold tracking-tight">
      {useWordmarkWeek(week)}/52
    </Link>
  );
}
