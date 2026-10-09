"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSyncExternalStore } from "react";

import { PlusIcon } from "@/components/brand/icons";
import { Wordmark } from "@/components/brand/Wordmark";
import { useAccount } from "@/components/account/AccountProvider";

const COMPACT_AFTER = 48;
const COMPACT_RELEASE = 8;

let compact = false;

function syncFromScroll() {
  const y = window.scrollY;
  const next = y > COMPACT_AFTER ? true : y < COMPACT_RELEASE ? false : compact;

  if (next !== compact) {
    compact = next;
  }
}

function subscribe(onChange: () => void) {
  let frame = 0;

  const handleScroll = () => {
    syncFromScroll();
    onChange();
  };

  const handlePageShow = () => {
    syncFromScroll();
    onChange();
  };

  window.addEventListener("scroll", handleScroll, { passive: true });
  window.addEventListener("pageshow", handlePageShow);
  syncFromScroll();
  onChange();

  frame = window.requestAnimationFrame(() => {
    syncFromScroll();
    onChange();
  });

  return () => {
    window.removeEventListener("scroll", handleScroll);
    window.removeEventListener("pageshow", handlePageShow);
    window.cancelAnimationFrame(frame);
  };
}

function getScrollCompact() {
  return compact;
}

function neverScrolled() {
  return false;
}

export function SiteHeader({ signedIn }: Readonly<{ signedIn: boolean }>) {
  const pathname = usePathname();
  const scrolledCompact = useSyncExternalStore(
    subscribe,
    getScrollCompact,
    neverScrolled,
  );
  const isMapPage = pathname === "/map" || pathname === "/map-preview";
  const compact = isMapPage ? true : scrolledCompact;

  if (pathname?.startsWith("/post/") && !pathname.includes("/delete")) {
    return null;
  }

  const compactLeft = signedIn
    ? "max(1rem, calc(100% - 345px))"
    : "max(1rem, calc(100% - 319px))";

  return (
    <>
      <div
        aria-hidden="true"
        className={`${isMapPage ? "h-[52px]" : "h-24"} w-full shrink-0`}
      />
      <header
        data-compact={compact ? "true" : "false"}
        suppressHydrationWarning
        className={`fixed top-0 inset-x-0 z-50 bg-zafe-banner text-white transition-shadow duration-200 ease-out motion-reduce:duration-0 ${
          compact ? "shadow-float" : ""
        }`}
      >
        <div
          className={`relative mx-auto w-full max-w-md px-4 transition-[height] duration-200 ease-out motion-reduce:duration-0 ${
            compact ? "h-[52px]" : "h-[98px]"
          }`}
        >
          <Link
            href="/"
            aria-label="Zafé"
            style={{
              left: isMapPage ? "50%" : compact ? compactLeft : "50%",
              transform: isMapPage
                ? "translate(-50%, calc(-50% - 1.5px)) scale(0.5)"
                : compact
                ? "translate(0%, calc(-50% - 1.5px)) scale(0.5)"
                : "translate(-50%, calc(-50% - 1px)) scale(1)",
              transformOrigin: isMapPage
                ? "center center"
                : compact
                ? "left center"
                : "center center",
            }}
            className="absolute top-1/2 block shrink-0 rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white transition-[left,transform] duration-200 ease-out motion-reduce:duration-0"
          >
            <Wordmark size="lg" lockup={!compact} />
          </Link>

          {!isMapPage ? (
            <div
              className={`absolute right-4 top-1/2 -translate-y-1/2 flex items-center gap-3 transition-[opacity,transform] duration-200 ease-out motion-reduce:duration-0 ${
                compact
                  ? "opacity-100 scale-100 pointer-events-auto"
                  : "opacity-0 scale-95 pointer-events-none"
              }`}
            >
              <div
                className="h-5 w-px shrink-0 bg-white/45"
                aria-hidden="true"
              />
              <div className="flex items-center gap-2">
                <PublishButton />
                {signedIn ? <MyListingsLink /> : <SignInButton />}
              </div>
            </div>
          ) : null}
        </div>
      </header>
    </>
  );
}

function PublishButton() {
  return (
    <Link
      href="/publish"
      className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full bg-white px-4 text-sm font-semibold text-primary shadow-sm transition duration-150 hover:bg-emerald-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white active:scale-95"
    >
      <PlusIcon size={16} />
      Publicar
    </Link>
  );
}

function MyListingsLink() {
  return (
    <Link
      href="/my-listings"
      className="inline-flex h-9 shrink-0 items-center rounded-full px-3 text-sm font-semibold text-white transition-colors hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
    >
      Mis avisos
    </Link>
  );
}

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
