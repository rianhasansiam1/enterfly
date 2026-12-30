"use client";

import { useLayoutEffect } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import Script from "next/script";

import { canTrackPage, trackPageView } from "@/lib/analytics/meta-pixel";

export default function MetaPixel() {
  const pathname = usePathname();
  const searchParams = useSearchParams();

  // Install the queue before next/script starts the asynchronous download.
  useLayoutEffect(() => {
    trackPageView();
  }, [pathname, searchParams]);

  if (!canTrackPage(pathname, searchParams)) return null;

  return (
    <Script
      id="meta-pixel"
      src="https://connect.facebook.net/en_US/fbevents.js"
      strategy="afterInteractive"
    />
  );
}
