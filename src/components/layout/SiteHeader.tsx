"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";

import { PlusIcon, } from "@/components/brand/icons";
import { Wordmark } from "@/components/brand/Wordmark";
import { useAccount } from "@/components/account/AccountProvider";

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
 * Sticky header carrying the brand and, for a visitor without an account, the one
 * button that starts one.
 *
 * Navigation lives in the bottom bar, which is why the compact state has almost
 * nothing to hide. What it does have is the sign in button, and it stays visible
 * in both states: a control that appears when you scroll is a control that is not
 * there when you arrive.
 *
 * The condensed state is read with `useSyncExternalStore` instead of an effect
 * that sets state, because the server snapshot has to agree with the first
 * client render. An effect would paint the tall header and then jump, and the
 * hydration suite watches for exactly that.
 */
export function SiteHeader({ signedIn }: { signedIn: boolean }) {
  const compact = useSyncExternalStore(subscribe, isScrolled, neverScrolled);

  return (
    <header
      data-compact={compact ? "true" : "false"}
      className={`sticky top-0 z-50 bg-gradient-to-r from-primary to-primary-dark text-white transition-shadow duration-200 ${
        compact ? "shadow-[0_10px_30px_-12px_rgba(43,33,24,0.55)]" : ""
      }`}
    >
      <div
        className={`mx-auto flex w-full max-w-md items-center justify-between gap-3 px-4 transition-[padding] duration-200 ${
          compact ? "py-2" : "py-3"
        }`}
      >
        <Link
          href="/"
          aria-label="Ojete"
          className="shrink-0 rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
        >
          <Wordmark size={compact ? "sm" : "md"} lockup />
        </Link>

        {/*
          Hidden from somebody who is already inside: a button that offers to enter
          when you already entered is worse than no button. The decision was made on
          the server from the cookie, so it is right on the first paint and there is
          nothing to correct after hydration.
        */}
        {/*
          Two controls, both at constant height.

          The publish action used to be a pill floating over the bottom right of
          the page, above a translucent bar with three tabs. That arrangement is the
          iOS tab bar plus the Material button, and it is what made the site read as
          an app rather than a site. It also meant a fixed control sat on top of
          whatever the visitor was looking at.

          Both controls now live here. The elevation and the shape came with them:
          filled, rounded, the primary colour, large enough for a thumb. Only the
          position changed, and a fixed height keeps the condensing band honest.
        */}
        <PublishButton />

        {signedIn ? null : <SignInButton />}
      </div>
    </header>
  );
}

/**
 * The action the site exists for, in the header.
 *
 * Its height is fixed in both scroll states, and that is load bearing rather than
 * tidy. Condensing the header changes the height of the document, the browser
 * compensates the scroll position, and the hysteresis band exists to break the
 * resulting loop. A control whose height does not vary cannot widen the delta.
 */
function PublishButton() {
  return (
    <Link
      href="/publish"
      className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full bg-white px-4 text-sm font-semibold text-primary shadow-sm transition-transform duration-150 hover:bg-durazno/15 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white active:scale-95"
    >
      <PlusIcon size={16} />
      Publicar
    </Link>
  );
}

/**
 * The one control in the header.
 *
 * Its height is fixed in both scroll states, and that is load bearing rather than
 * tidy. The header changes height when it condenses, that changes the height of
 * the document, and the browser compensates the scroll position, which is the loop
 * the hysteresis band above exists to break. A control whose height does not vary
 * cannot widen that delta: the band is 32 pixels wide and the header loses 8,
 * whether or not something of a fixed size sits beside the mark.
 *
 * Outlined rather than filled, because the header is already a filled orange band
 * and a second solid block on it would read as a call to action louder than
 * publishing an aviso, which is what the site is actually for.
 */
function SignInButton() {
  const { openAccount } = useAccount();

  return (
    <button
      type="button"
      onClick={() =>
        openAccount(
          "Entrá con tu correo o con tu cuenta de Google y volvé a lo que estabas haciendo.",
        )
      }
      className="h-9 shrink-0 rounded-full border border-white/70 px-4 text-sm font-semibold text-white transition-colors hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
    >
      Entrar
    </button>
  );
}
