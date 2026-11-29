"use client";

/**
 * Runs during HTML parsing on full page loads. On the client it renders as text/plain so React
 * does not warn about script tags (pattern from Next's "preventing flash before hydration" guide).
 */
export function InlineScript({ html }: { html: string }) {
  return (
    <script
      type={typeof window === "undefined" ? "text/javascript" : "text/plain"}
      suppressHydrationWarning
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
