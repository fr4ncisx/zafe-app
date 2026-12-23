"use client";

import { useAccount } from "@/components/account/AccountProvider";

/**
 * The sign in button, away from the header.
 *
 * Same control as the header's, with the same fixed height: a page that
 * invites a stranger to enter shows the same door they already saw. The reason
 * names where they are, so the dialog that opens does not ask them to guess
 * why they are being asked.
 */
export function SignInPrompt({ reason }: { reason: string }) {
  const { openAccount } = useAccount();

  return (
    <button
      type="button"
      onClick={() => openAccount(reason)}
      className="inline-flex min-h-11 shrink-0 items-center rounded-full bg-primary px-5 text-sm font-semibold text-white transition-colors hover:bg-primary-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
    >
      Entrar
    </button>
  );
}
