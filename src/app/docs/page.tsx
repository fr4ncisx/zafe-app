import { notFound } from "next/navigation";
import { ApiDocsClient } from "@/components/docs/ApiDocsClient";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Documentación de la API",
  description: "Documentación interactiva de la API REST de Zafé para desarrolladores.",
  robots: {
    index: false,
    follow: false,
  },
};

export default function DocsPage() {
  const isDev = process.env.NODE_ENV !== "production";
  const allowInProd = process.env.ENABLE_API_DOCS === "true";

  if (!isDev && !allowInProd) {
    notFound();
  }

  return <ApiDocsClient />;
}
