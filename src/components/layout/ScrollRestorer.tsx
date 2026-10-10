"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";

const STORAGE_KEY = "zafe_scroll_position";

export function ScrollRestorer() {
  const pathname = usePathname();
  const currentPathRef = useRef(pathname);
  const scrollRef = useRef(0);

  useEffect(() => {
    currentPathRef.current = pathname;
    if (pathname === "/") {
      try {
        const stored = sessionStorage.getItem(STORAGE_KEY);
        if (stored) {
          const parsed = JSON.parse(stored) as { path: string; y: number };
          if (parsed && typeof parsed.y === "number" && parsed.y > 0) {
            const targetY = parsed.y;
            requestAnimationFrame(() => {
              window.scrollTo({ top: targetY, behavior: "instant" });
              setTimeout(() => {
                window.scrollTo({ top: targetY, behavior: "instant" });
                sessionStorage.removeItem(STORAGE_KEY);
              }, 100);
            });
          }
        }
      } catch {}
    }
  }, [pathname]);

  useEffect(() => {
    function handleScroll() {
      if (pathname === "/") {
        scrollRef.current = window.scrollY;
      }
    }

    function recordCurrentScroll(event: Event) {
      const target = event.target as HTMLElement | null;
      const link = target?.closest("a");
      if (link?.href && link.href.includes("/post/")) {
        try {
          const y = window.scrollY || scrollRef.current;
          if (y > 0) {
            sessionStorage.setItem(
              STORAGE_KEY,
              JSON.stringify({
                path: currentPathRef.current,
                y,
              }),
            );
          }
        } catch {}
      }
    }

    function handlePopState() {
      try {
        const stored = sessionStorage.getItem(STORAGE_KEY);
        if (stored) {
          const parsed = JSON.parse(stored) as { path: string; y: number };
          if (parsed && typeof parsed.y === "number" && parsed.y > 0) {
            const targetY = parsed.y;
            requestAnimationFrame(() => {
              window.scrollTo({ top: targetY, behavior: "instant" });
              setTimeout(() => {
                window.scrollTo({ top: targetY, behavior: "instant" });
                sessionStorage.removeItem(STORAGE_KEY);
              }, 100);
            });
          }
        }
      } catch {}
    }

    window.addEventListener("scroll", handleScroll, { passive: true });
    document.addEventListener("pointerdown", recordCurrentScroll, { capture: true, passive: true });
    document.addEventListener("click", recordCurrentScroll, { capture: true, passive: true });
    window.addEventListener("popstate", handlePopState);

    return () => {
      window.removeEventListener("scroll", handleScroll);
      document.removeEventListener("pointerdown", recordCurrentScroll, { capture: true });
      document.removeEventListener("click", recordCurrentScroll, { capture: true });
      window.removeEventListener("popstate", handlePopState);
    };
  }, [pathname]);

  return null;
}
