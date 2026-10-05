import { searchAddresses } from "@/lib/geocoder";
import { ipIdentifier, withRateLimit } from "@/lib/guards";
import { badRequest, fieldErrors, upstreamUnavailable } from "@/lib/problem";
import { geocodeQuerySchema } from "@/validations/listing";

export async function GET(request: Request) {
  return withRateLimit(request, "geocode", ipIdentifier(request, "geocode"), async () => {
    const { searchParams } = new URL(request.url);

    const parsed = geocodeQuerySchema.safeParse({ q: searchParams.get("q") });

    if (!parsed.success) {
      return badRequest(
        "Escribí una dirección para buscar.",
        fieldErrors(parsed.error.issues),
      );
    }

    try {
      const results = await searchAddresses(parsed.data.q);

      return Response.json({ results }, { headers: { "cache-control": "no-store" } });
    } catch {
      // The form keeps working with manual coordinates when this fails.
      return upstreamUnavailable(
        "La búsqueda de direcciones no está disponible. Cargá el punto en el mapa o escribí las coordenadas.",
      );
    }
  });
}
