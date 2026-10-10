import { reverseGeocode, searchAddresses, searchSantaFeStreets } from "@/lib/geocoder";
import { isPointInWaterBody } from "@/lib/geo-zones";
import { ipIdentifier, withRateLimit } from "@/lib/guards";
import { badRequest, fieldErrors, upstreamUnavailable } from "@/lib/problem";
import { geocodeQuerySchema } from "@/validations/listing";

export async function GET(request: Request) {
  return withRateLimit(request, "geocode", ipIdentifier(request, "geocode"), async () => {
    const { searchParams } = new URL(request.url);

    const latParam = searchParams.get("lat");
    const lngParam = searchParams.get("lng");
    const qParam = searchParams.get("q");

    const parsed = geocodeQuerySchema.safeParse({
      q: qParam ?? undefined,
      lat: latParam ? Number(latParam) : undefined,
      lng: lngParam ? Number(lngParam) : undefined,
    });

    if (!parsed.success) {
      return badRequest(
        "Escribí una dirección para buscar o especificá coordenadas.",
        fieldErrors(parsed.error.issues),
      );
    }

    try {
      if (parsed.data.lat !== undefined && parsed.data.lng !== undefined) {
        if (isPointInWaterBody(parsed.data.lat, parsed.data.lng)) {
          return badRequest(
            "La coordenada seleccionada se encuentra en una zona de agua o no habitable.",
            {
              lat: [
                "La ubicación está en una zona de agua o no habitable (río, laguna o bañado).",
              ],
            },
          );
        }

        const label = await reverseGeocode(parsed.data.lat, parsed.data.lng);
        return Response.json({ label }, { headers: { "cache-control": "no-store" } });
      }

      const results = await searchAddresses(parsed.data.q!);
      return Response.json({ results }, { headers: { "cache-control": "no-store" } });
    } catch {
      if (parsed.data.q) {
        const fallbackResults = searchSantaFeStreets(parsed.data.q);
        if (fallbackResults.length > 0) {
          return Response.json(
            { results: fallbackResults },
            { headers: { "cache-control": "no-store" } },
          );
        }
      }

      return upstreamUnavailable(
        "La búsqueda de direcciones no está disponible. Cargá el punto en el mapa.",
      );
    }
  });
}
