"use client";

import { useEffect, useState, type ReactNode } from "react";

/** A plain form whose button shows that the request is on its way. */
export default function PostForm({
  action,
  className,
  children,
  submit,
  submitClassName,
}: {
  action: string;
  className?: string;
  children?: ReactNode;
  submit: ReactNode;
  submitClassName: string;
}) {
  const [pending, setPending] = useState(false);

  // The back button can restore this page as it was left.
  useEffect(() => {
    const reset = () => setPending(false);
    window.addEventListener("pageshow", reset);
    return () => window.removeEventListener("pageshow", reset);
  }, []);

  return (
    <form action={action} method="post" className={className} onSubmit={() => setPending(true)}>
      {children}
      <button className={submitClassName} disabled={pending} aria-busy={pending}>
        {submit}
      </button>
    </form>
  );
}
