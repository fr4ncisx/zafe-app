"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { ChevronDown, FileText, LogOut } from "lucide-react";

import { PlusIcon } from "@/components/brand/icons";
import { Wordmark } from "@/components/brand/Wordmark";
import { useAccount } from "@/components/account/AccountProvider";
import type { UserSummary } from "@/lib/user";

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

type SiteHeaderProps = {
  user?: UserSummary | null;
  signedIn?: boolean;
};

export function SiteHeader({
  user,
  signedIn: legacySignedIn,
}: Readonly<SiteHeaderProps>) {
  const headerRef = useRef<HTMLElement>(null);
  const [reservedHeight, setReservedHeight] = useState<number>();
  const signedIn = Boolean(user) || Boolean(legacySignedIn);
  const pathname = usePathname();
  const scrolledCompact = useSyncExternalStore(
    subscribe,
    getScrollCompact,
    neverScrolled,
  );
  const isHomePage = pathname === "/";
  const isMapPage = pathname === "/map";
  const isCompact = isHomePage ? scrolledCompact : true;
  const showActions = isCompact && !isMapPage;

  useEffect(() => {
    const header = headerRef.current;
    if (!header) return;
    let largestHeight = 0;
    let previousScale = "";
    const measure = () => {
      const height = header.getBoundingClientRect().height;
      const rootSize = Number.parseFloat(getComputedStyle(document.documentElement).fontSize);
      const scale = rootSize + ":" + document.documentElement.clientWidth;
      if (scale !== previousScale) largestHeight = 0;
      previousScale = scale;
      largestHeight = Math.max(largestHeight, height, rootSize * 6);
      setReservedHeight(isHomePage ? largestHeight : height);
      document.documentElement.style.setProperty("--zafe-header-height", height + "px");
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(header);
    return () => {
      observer.disconnect();
      document.documentElement.style.removeProperty("--zafe-header-height");
    };
  }, [pathname, isHomePage]);

  if (pathname?.startsWith("/post/") && !pathname.includes("/delete")) {
    return null;
  }

  return (
    <>
      <a href="#main-content" className="sr-only rounded-lg bg-white px-4 py-3 font-semibold text-primary-dark shadow-float focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:outline-2 focus:outline-offset-2 focus:outline-primary">Saltar al contenido</a>
      <div
        aria-hidden="true"
        style={{ height: reservedHeight }}
        className={`${isHomePage ? "min-h-24" : "min-h-16"} w-full shrink-0`}
      />
      <header
        ref={headerRef}
        data-compact={isCompact ? "true" : "false"}
        suppressHydrationWarning
        className={`fixed top-0 inset-x-0 z-50 bg-zafe-banner text-white transition-shadow duration-200 ease-out motion-reduce:duration-0 ${
          isCompact ? "shadow-float" : ""
        }`}
      >
        <div
          className={
            showActions
              ? "flex min-h-16 w-full flex-wrap items-center justify-between gap-3 px-3 py-2.5 sm:px-6 lg:px-8 md:grid md:grid-cols-3 md:items-center md:gap-4"
              : `flex w-full items-center justify-center px-4 py-2.5 sm:px-6 lg:px-8 ${isCompact ? "min-h-16" : "min-h-24"}`
          }
        >
          {showActions && <div aria-hidden="true" className="hidden md:block" />}

          <Link
            href="/"
            aria-label="Zafé"
            className={`inline-flex min-h-11 shrink-0 items-center rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white ${
              showActions ? "md:justify-self-center" : ""
            }`}
          >
            <Wordmark size={isCompact ? "sm" : "md"} lockup={!isCompact} />
          </Link>

          {showActions && (
            <div className="flex max-w-full flex-wrap items-center justify-end gap-2.5 sm:gap-3 md:justify-self-end">
              <PublishButton />
              {signedIn ? (
                <UserMenu user={user ?? { displayName: "Mi cuenta", email: null }} />
              ) : (
                <SignInButton />
              )}
            </div>
          )}
        </div>
      </header>
    </>
  );
}

function PublishButton() {
  return (
    <Link
      href="/publish"
      className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full bg-white px-4 text-sm font-semibold text-primary-dark shadow-card transition-colors duration-150 hover:bg-emerald-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white active:scale-95 sm:px-5"
    >
      <PlusIcon size={16} />
      Publicar
    </Link>
  );
}

function UserMenu({ user }: { user: UserSummary }) {
  const [open, setOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [signOutError, setSignOutError] = useState(false);
  const router = useRouter();
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;

    function handleClickOutside(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
      }
    }

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  async function handleSignOut() {
    if (signingOut) return;
    setSigningOut(true);
    setSignOutError(false);
    try {
      const response = await fetch("/api/auth/signout", { method: "POST" });
      if (!response.ok) throw new Error();
      router.push("/");
      router.refresh();
    } catch {
      setSignOutError(true);
      setSigningOut(false);
    }
  }

  return (
    <div ref={menuRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-haspopup="menu"
        className="inline-flex min-h-11 shrink-0 items-center justify-center gap-1.5 rounded-full border border-white/40 bg-primary-dark pl-3.5 pr-2.5 text-xs sm:text-sm font-semibold leading-none text-white transition hover:underline active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
      >
        <span className="truncate max-w-16 sm:max-w-28 leading-none">{user.displayName}</span>
        <ChevronDown
          size={14}
          className={`shrink-0 transition-transform duration-200 ${open ? "rotate-180" : ""}`}
        />
      </button>

      {open && (
        <div
          role="menu"
          className="zafe-user-menu rounded-2xl border border-border bg-white p-1.5 shadow-float z-50 text-foreground"
        >
          <div className="px-3 py-2 border-b border-border/60 mb-1">
            <p className="text-xs font-bold text-foreground truncate">{user.displayName}</p>
            {user.email ? (
              <p className="truncate text-xs text-foreground/80">{user.email}</p>
            ) : null}
          </div>

          <Link
            href="/my-listings"
            role="menuitem"
            onClick={() => setOpen(false)}
            className="flex items-center min-h-11 gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-foreground hover:bg-neutral-100 transition active:scale-98"
          >
            <FileText size={14} className="shrink-0 text-foreground/80" />
            Mis avisos
          </Link>

          <button
            type="button"
            role="menuitem"
            aria-disabled={signingOut}
            onClick={handleSignOut}
            className="flex w-full items-center min-h-11 gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-lost-dark hover:bg-red-50 transition active:scale-98 aria-disabled:opacity-60"
          >
            <LogOut size={14} className="shrink-0 text-lost-dark" />
            {signingOut ? "Cerrando…" : "Cerrar sesión"}
          </button>
          {signOutError && <p role="alert" className="px-3 py-2 text-sm text-lost-dark">No pudimos cerrar la sesión. Probá de nuevo.</p>}
        </div>
      )}
    </div>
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
      className="min-h-11 shrink-0 rounded-full border border-white/50 bg-primary px-4 text-sm font-semibold text-white shadow-card transition-colors hover:bg-primary-dark hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white sm:px-5"
    >
      Entrar
    </button>
  );
}
