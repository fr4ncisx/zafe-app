import type { Metadata } from "next";
import { Figtree, Pacifico } from "next/font/google";
import { connection } from "next/server";

import { AccountProvider } from "@/components/account/AccountProvider";
import { BottomNav } from "@/components/layout/BottomNav";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { hasSessionCookie } from "@/lib/supabase/server";
import { siteDescription, siteName, siteUrl } from "@/lib/site";

import "./globals.css";

const figtree = Figtree({
  variable: "--font-figtree",
  subsets: ["latin"],
  display: "swap",
});

/**
 * The brand face, used only by the wordmark. Pacifico ships a single weight, so
 * the weight is explicit: next/font refuses variable options for a static font.
 */
const script = Pacifico({
  variable: "--font-script",
  subsets: ["latin"],
  weight: "400",
  display: "swap",
});

const TITLE = "Ojete - Perdidos y encontrados en Santa Fe";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: TITLE,
    template: `%s | ${siteName}`,
  },
  description: siteDescription,
  applicationName: siteName,
  openGraph: {
    type: "website",
    siteName,
    locale: "es_AR",
    title: TITLE,
    description: siteDescription,
    url: siteUrl,
  },
  twitter: {
    card: "summary_large_image",
    title: TITLE,
    description: siteDescription,
  },
  robots: { index: true, follow: true },
  alternates: { canonical: "/" },
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  /**
   * Every page renders per request, and this is the one line that guarantees
   * it. The Content Security Policy carries a nonce that changes on every
   * request, and the header and the bottom bar are client components, so a
   * prerendered page would carry a nonce that no longer matches the response
   * header and the browser would refuse to run its scripts. A page that looks
   * right and never hydrates is the exact failure this guards against.
   */
  await connection();

  /*
    Read once per request, from the cookie, to decide whether the header draws the
    "Entrar" button. No round trip: this runs on every page of the site and a
    network call to the auth server on every render of a page that does not need an
    account would be a price paid by every visitor to label one button.
  */
  const signedIn = await hasSessionCookie();

  return (
    <html lang="es-AR" className={`${figtree.variable} ${script.variable} h-full`}>
      {/* Phone first: the content column is capped at phone width and centred on a
          desktop screen. The bottom padding clears the navigation bar and the
          floating publish button that sits above it. */}
      <body className="flex min-h-full flex-col bg-fondo pb-36 antialiased">
        {/*
          One account dialog for the whole site, mounted here because the two
          gated flows are a form and a button on a notice, and neither can be the
          owner of the dialog it has to open. It renders nothing until something
          asks for it, and the supabase client it needs is imported the moment
          somebody presses the Google button.
        */}
        <AccountProvider>
          <SiteHeader signedIn={signedIn} />
          <main className="mx-auto w-full max-w-md flex-1 px-4 py-6">{children}</main>
          <SiteFooter />
          <BottomNav />
        </AccountProvider>
      </body>
    </html>
  );
}