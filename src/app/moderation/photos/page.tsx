import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { fetchPendingPhotoReviews, fetchSessionUser } from "@/lib/api-client";
import { PhotoModerationPanel } from "./PhotoModerationPanel";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Revisión de fotos", robots: { index: false, follow: false } };

export default async function ModerationPhotosPage() {
  const session = await fetchSessionUser();
  if (!session || (session.role !== "MODERATOR" && session.role !== "ADMIN")) notFound();

  const reviews = await fetchPendingPhotoReviews();
  if (!reviews) notFound();

  return (
    <section className="space-y-4 p-4">
      <h1 className="text-xl font-semibold">Revisión de fotos</h1>
      <PhotoModerationPanel reviews={reviews} />
    </section>
  );
}
