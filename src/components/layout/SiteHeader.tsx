"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";

import { Wordmark } from "@/components/brand/Wordmark";

/**
 * Scroll distance after which the header condenses.
 *
 * The two numbers are a hysteresis band, not a typo. Condensing changes the
 * height of the header, which changes the height of the document, which makes
 * the browser adjust the scroll position to keep the content under the cursor
 * still. With a single threshold that adjustment can cross the threshold again,
 * the header expands, the document grows, the browser scrolls back, and React
 * ends up in an endless update loop while the visitor reads a notice. The band
 * is wider than the height the header loses, so the state settles on one side.
 */
const COMPACT_AFTER = 48;
const COMPACT_RELEASE = 16;

/**
 * Last computed state. Module scope on purpose: `getSnapshot` has to stay pure
 * for React, and hysteresis is a function of the previous answer, not only of
 * the scroll position. Repeated calls with the same scroll position still return
 * the same value, which is the part React relies on.
 */
let compact = false;

function subscribe(onChange: () => void) {
  window.addEventListener("scroll", onChange, { passive: true });

  return () => window.removeEventListener("scroll", onChange);
}

function isScrolled() {
  const y = window.scrollY;

  if (y > COMPACT_AFTER) {
    compact = true;
  } else if (y < COMPACT_RELEASE) {
    compact = false;
  }

  return compact;
}

/** The server has no scroll position, so it always renders the tall header. */
function neverScrolled() {
  return false;
}

/**
 * Sticky header carrying the brand and nothing else.
 *
 * Navigation lives in the bottom bar, which is why the compact state has
 * nothing to hide: there is only ever the mark here.
 *
 * The condensed state is read with `useSyncExternalStore` instead of an effect
 * that sets state, because the server snapshot has to agree with the first
 * client render. An effect would paint the tall header and then jump, and the
 * hydration suite watches for exactly that.
 */
export function SiteHeader() {
  const compact = useSyncExternalStore(subscribe, isScrolled, neverScrolled);

  return (
    <header
      data-compact={compact ? "true" : "false"}
      className={`sticky top-0 z-50 bg-gradient-to-r from-primary to-primary-dark text-white transition-shadow duration-200 ${
        compact ? "shadow-[0_10px_30px_-12px_rgba(43,33,24,0.55)]" : ""
      }`}
    >
      <div
        className={`mx-auto flex w-full max-w-md items-center px-4 transition-[padding] duration-200 ${
          compact ? "py-2" : "py-3"
        }`}
      >
        <Link
          href="/"
          aria-label="Ojete"
          className="rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
        >
          <Wordmark size={compact ? "sm" : "md"} />
        </Link>
      </div>
    </header>
  );
}