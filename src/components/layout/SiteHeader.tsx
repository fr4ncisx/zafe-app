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
  const signedIn = Boolean(user) || Boolean(legacySignedIn);
  const pathname = usePathname();
  const scrolledCompact = useSyncExternalStore(
    subscribe,
    getScrollCompact,
    neverScrolled,
  );
  const isHomePage = pathname === "/";
  const isMapPage = pathname === "/map";
  const compact = isHomePage ? scrolledCompact : true;

  if (pathname?.startsWith("/post/") && !pathname.includes("/delete")) {
    return null;
  }

  const compactLeft = signedIn
    ? "max(1rem, calc(100% - 345px))"
    : "max(1rem, calc(100% - 319px))";

  return (
    <>
      <a href="#main-content" className="sr-only rounded-lg bg-white px-4 py-3 font-semibold text-primary-dark shadow-float focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[100] focus:outline-2 focus:outline-offset-2 focus:outline-primary">Saltar al contenido</a>
      <div
        aria-hidden="true"
        className={`${isHomePage ? "h-24" : "h-[52px]"} w-full shrink-0`}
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
              aria-hidden={!compact}
              inert={!compact}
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
                {signedIn ? (
                  <UserMenu user={user ?? { displayName: "Mi cuenta", email: null }} />
                ) : (
                  <SignInButton />
                )}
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

function UserMenu({ user }: { user: UserSummary }) {
  const [open, setOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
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
    setSigningOut(true);
    try {
      await fetch("/api/auth/signout", { method: "POST" });
    } catch {}

    router.push("/");
    router.refresh();
  }

  return (
    <div ref={menuRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-haspopup="menu"
        className="inline-flex min-h-9 h-9 shrink-0 items-center justify-center gap-1.5 rounded-full border border-white/40 bg-white/10 pl-3.5 pr-2.5 text-xs sm:text-sm font-semibold leading-none text-white transition hover:bg-white/20 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
      >
        <span className="truncate max-w-[100px] sm:max-w-[130px] leading-none">{user.displayName}</span>
        <ChevronDown
          size={14}
          className={`shrink-0 transition-transform duration-200 ${open ? "rotate-180" : ""}`}
        />
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 top-full mt-2 w-48 rounded-2xl border border-borde bg-white p-1.5 shadow-float z-50 text-texto"
        >
          <div className="px-3 py-2 border-b border-borde/60 mb-1">
            <p className="text-xs font-bold text-texto truncate">{user.displayName}</p>
            {user.email ? (
              <p className="text-[11px] text-texto/60 truncate">{user.email}</p>
            ) : null}
          </div>

          <Link
            href="/my-listings"
            role="menuitem"
            onClick={() => setOpen(false)}
            className="flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-texto hover:bg-neutral-100 transition active:scale-98"
          >
            <FileText size={14} className="shrink-0 text-texto/70" />
            Mis avisos
          </Link>

          <button
            type="button"
            role="menuitem"
            disabled={signingOut}
            onClick={handleSignOut}
            className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-red-600 hover:bg-red-50 transition active:scale-98 disabled:opacity-60"
          >
            <LogOut size={14} className="shrink-0 text-red-600" />
            {signingOut ? "Cerrando…" : "Cerrar sesión"}
          </button>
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
      className="h-9 shrink-0 rounded-full border border-white/70 px-4 text-sm font-semibold text-white transition-colors hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
    >
      Entrar
    </button>
  );
}
