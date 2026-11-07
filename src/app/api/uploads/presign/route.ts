export async function POST() {
  return Response.json({ detail: "Revisá la foto antes de subirla usando el formulario de publicación." }, { status: 410, headers: { "cache-control": "no-store" } });
}
