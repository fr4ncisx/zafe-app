"use client";

import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState, useTransition } from "react";

import { buildPageHref } from "@/lib/link-query";

/**
 * How long the field waits after the last keystroke.
 *
 * Long enough that typing a word does not fire one request per letter, short
 * enough that the list feels like it answered. 400 ms is what the interface
 * guideline calls comfortable: under about 200 ms the request competes with the
 * keystroke, and over about 600 ms the visitor thinks it is broken and reaches
 * for the button instead.
 */
export const SEARCH_DEBOUNCE_MS = 400;

type SearchBoxProps = {
  /** Where the form posts without javascript. */
  action: string;
  /** The search the url currently carries. */
  value: string;
  /**
   * The other filters, so a new search keeps the tags and the order instead of
   * throwing them away. `q` and `page` are ignored: a search starts at page one.
   */
  query: Record<string, string | number | undefined>;
};

/**
 * The search field, with the debounce as an enhancement over a real form.
 *
 * Without javascript this is an ordinary `<form method="get">`: the hidden inputs
 * carry the filters that are already applied, the button submits, and the browser
 * navigates. With javascript the keystrokes still show up immediately in the
 * field, the request waits 400 ms after the last one, and the navigation happens
 * inside a transition so the pending state is available and a slow request never
 * blocks typing.
 *
 * There is no fetch and no AbortController here on purpose. A hand rolled request
 * would mean reading the rendered list out of a string and replacing it, which is
 * the same result with more code and a second place where the list can be wrong.
 * `router.replace` inside a transition already discards a superseded result.
 */
export function SearchBox({ action, value, query }: SearchBoxProps) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [text, setText] = useState(value);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // A search that arrived from somewhere else, the back button or a chip, has to
  // overwrite what is in the field. Setting state while rendering is the pattern
  // React documents for a prop that changes the state it came from: it re-renders
  // before the browser paints, so the field never shows the old text for a frame.
  const [synced, setSynced] = useState(value);

  if (value !== synced) {
    setSynced(value);
    setText(value);
  }

  useEffect(() => {
    return () => {
      if (timer.current) {
        clearTimeout(timer.current);
      }
    };
  }, []);

  function search(next: string) {
    startTransition(() => {
      // `replace`, not `push`: typing is not navigation the visitor asked to be
      // able to go back to, and a history entry per keystroke would make the back
      // button useless.
      router.replace(buildPageHref(action, query, { q: next, page: 1 }), {
        scroll: false,
      });
    });
  }

  function schedule(next: string) {
    setText(next);

    if (timer.current) {
      clearTimeout(timer.current);
    }

    timer.current = setTimeout(() => search(next), SEARCH_DEBOUNCE_MS);
  }

  const inputId = useId();

  return (
    <form
      action={action}
      method="get"
      role="search"
      aria-busy={pending}
      onSubmit={(event) => {
        event.preventDefault();

        if (timer.current) {
          clearTimeout(timer.current);
        }

        search(text);
      }}
      className="flex flex-col gap-2"
    >
      <label htmlFor={inputId} className="sr-only">
        Buscar avisos
      </label>

      <div className="flex gap-2">
        <input
          id={inputId}
          name="q"
          type="search"
          value={text}
          autoComplete="off"
          placeholder="Buscar objeto, mascota o zona"
          onChange={(event) => schedule(event.target.value)}
          className="min-h-11 min-w-44 flex-1 rounded-xl border border-border-control bg-white px-3.5 py-2.5 text-foreground placeholder:text-foreground/80"
        />
        <button
          type="submit"
          className="min-h-11 rounded-xl bg-primary px-5 py-2.5 font-medium text-white transition-colors hover:bg-primary-dark"
        >
          Buscar
        </button>
      </div>

      {/*
        The filters that are already applied, so the form submits them even
        though javascript would have kept them. `page` is left out on purpose:
        a new search starts at the first page.
      */}
      {Object.entries(query)
        .filter(([key, entry]) => key !== "q" && key !== "page" && entry !== undefined && entry !== "")
        .map(([key, entry]) => (
          <input key={key} type="hidden" name={key} value={String(entry)} />
        ))}
    </form>
  );
}
