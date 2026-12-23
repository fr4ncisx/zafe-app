"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";

import { AccountModal } from "./AccountModal";

/**
 * Who owns the account dialog.
 *
 * The two gated routes answer 401 in Spanish and nothing more, so a visitor whose
 * session is missing has to be told what to do from somewhere else. Both places
 * that can receive a 401, the publish form and the contact reveal, are client
 * components already, and both are far apart in the tree. A dialog that each of
 * them rendered would be two dialogs that drift, so the state lives here and the
 * provider renders the one dialog.
 *
 * The reason travels with the call because the two cases are not the same
 * sentence: publishing needs an account, seeing a contact also needs one, and a
 * person halfway through a form deserves to be told why the form is waiting.
 */
type AccountContextValue = {
  open: boolean;
  openAccount: (reason?: string, returnTo?: string) => void;
  closeAccount: () => void;
};

const AccountContext = createContext<AccountContextValue | null>(null);

/** Throws rather than returning null, so a missing provider is a loud mistake. */
export function useAccount(): AccountContextValue {
  const value = useContext(AccountContext);

  if (!value) {
    throw new Error("useAccount necesita un AccountProvider en el árbol.");
  }

  return value;
}

export function AccountProvider({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const [returnTo, setReturnTo] = useState<string>();
  const [reason, setReason] = useState<string | null>(null);

  /*
    The dialog is remounted on every open instead of being reset from inside.
    Writing that reset as an effect would mean setting state during an effect, and
    a fresh mount gets it for free: a new dialog always opens on the form, never on
    the "check your inbox" screen of a link sent on a previous visit, and never with
    an error somebody already read.
  */
  const [nonce, setNonce] = useState(0);

  useEffect(() => {
    function handleUnhandledRejection(event: PromiseRejectionEvent) {
      const reason = event.reason;
      const stack =
        typeof reason?.stack === "string"
          ? reason.stack
          : typeof reason?.message === "string"
            ? reason.message
            : "";
      if (
        stack.includes("chrome-extension://") ||
        stack.includes("moz-extension://")
      ) {
        event.preventDefault();
      }
    }

    window.addEventListener("unhandledrejection", handleUnhandledRejection);

    return () => {
      window.removeEventListener("unhandledrejection", handleUnhandledRejection);
    };
  }, []);

  const openAccount = useCallback((next?: string, target?: string) => {
    setReturnTo(target);
    setReason(next ?? null);
    setNonce((current) => current + 1);
    setOpen(true);
  }, []);

  const closeAccount = useCallback(() => {
    setOpen(false);
    setReason(null);
  }, []);

  const value = useMemo(
    () => ({ open, openAccount, closeAccount }),
    [open, openAccount, closeAccount],
  );

  return (
    <AccountContext.Provider value={value}>
      {children}
      <AccountModal key={nonce} open={open} reason={reason} returnTo={returnTo} onClose={closeAccount} />
    </AccountContext.Provider>
  );
}
