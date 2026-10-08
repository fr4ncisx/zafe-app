import { redirect } from "next/navigation";

type PageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function FoundPage({ searchParams }: PageProps) {
  const params = await searchParams;
  const sp = new URLSearchParams();
  sp.set("type", "FOUND");
  for (const [k, v] of Object.entries(params)) {
    if (k !== "type" && typeof v === "string") {
      sp.set(k, v);
    }
  }
  redirect(`/?${sp.toString()}`);
}
