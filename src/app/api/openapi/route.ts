import { notFound } from "next/navigation";
import { openApiSpec } from "@/lib/openapi";

export const dynamic = "force-dynamic";

export async function GET() {
  const isDev = process.env.NODE_ENV !== "production";
  const allowInProd = process.env.ENABLE_API_DOCS === "true";

  if (!isDev && !allowInProd) {
    notFound();
  }

  return Response.json(openApiSpec, {
    headers: {
      "cache-control": "no-store",
    },
  });
}
