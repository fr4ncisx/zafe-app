import "dotenv/config";

import { createCipheriv, createHmac, randomBytes } from "node:crypto";

import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";
import { listingSearchText } from "@/lib/search";
import { readListing } from "@/lib/tagger";

const databaseUrl = process.env.DATABASE_URL ?? "";
const contactKey = Buffer.from(process.env.CONTACT_ENCRYPTION_KEY ?? "", "base64");
const tokenSecret = Buffer.from(process.env.TOKEN_SECRET ?? "", "base64");

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: databaseUrl }),
});

if (!/127\.0\.0\.1:54322|localhost:54322/.test(databaseUrl)) {
  throw new Error(
    "Demo listing seeding is restricted to the local Supabase database on port 54322.",
  );
}

const SECOND = 1000;
const MINUTE = 60 * SECOND;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

const image = (id: string) => `https://images.unsplash.com/${id}?w=900&q=80`;

function encryptDemoContact(value: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", contactKey, iv);
  const ciphertext = Buffer.concat([cipher.update(value, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();

  return `v1:${Buffer.concat([iv, tag, ciphertext]).toString("base64")}`;
}

function demoTokenHash(): string {
  return createHmac("sha256", tokenSecret).update(randomBytes(32)).digest("hex");
}

type DemoListing = {
  type: "LOST" | "FOUND";
  title: string;
  description: string;
  locationLabel: string;
  lat: number;
  lng: number;
  photoUrl: string;
  ageMs: number;
};

const listings: DemoListing[] = [
  {
    type: "LOST",
    title: "Perro labrador mestizo dorado",
    description: "Se perdió cerca de la Costanera Este. Tiene collar negro y responde al nombre de Simón.",
    locationLabel: "Costanera Este",
    lat: -31.6215,
    lng: -60.686,
    photoUrl: image("photo-1552053831-71594a27632d"),
    ageMs: 35 * SECOND,
  },
  {
    type: "LOST",
    title: "Gato atigrado gris con ojos verdes",
    description: "Se escapó de un balcón por calle Necochea. Es miedoso pero muy cariñoso.",
    locationLabel: "Barrio Candioti Sur",
    lat: -31.643,
    lng: -60.692,
    photoUrl: image("photo-1514888286974-6c03e2ca1dba"),
    ageMs: 4 * MINUTE,
  },
  {
    type: "LOST",
    title: "Billetera de cuero marrón con DNI",
    description: "Extraviada en la zona comercial de la peatonal. Contiene tarjetas y documentación personal.",
    locationLabel: "Peatonal San Martín",
    lat: -31.648,
    lng: -60.7085,
    photoUrl: image("photo-1627123424574-724758594e93"),
    ageMs: 22 * MINUTE,
  },
  {
    type: "LOST",
    title: "Llaves con cinta azul y llavero",
    description: "Juego de cuatro llaves con cinta azul y un llavero metálico en la zona de la plaza.",
    locationLabel: "Plaza Constituyentes",
    lat: -31.636,
    lng: -60.704,
    photoUrl: image("photo-1582139329536-e7284fece509"),
    ageMs: 50 * MINUTE,
  },
  {
    type: "LOST",
    title: "Mochila urbana impermeable negra",
    description: "Olvidada en el hall central de la terminal. Tiene un termo de acero y cuadernos de estudio.",
    locationLabel: "Terminal de Ómnibus",
    lat: -31.6435,
    lng: -60.702,
    photoUrl: image("photo-1553062407-98eeb64c6a62"),
    ageMs: 2 * HOUR,
  },
  {
    type: "LOST",
    title: "Anteojos de sol marco carey",
    description: "Se cayeron de la bicicleta mientras andaba por el paseo de la costanera cerca del faro.",
    locationLabel: "Costanera Oeste",
    lat: -31.628,
    lng: -60.691,
    photoUrl: image("photo-1511499767150-a48a237f0083"),
    ageMs: 5 * HOUR,
  },
  {
    type: "LOST",
    title: "Auriculares inalámbricos blancos",
    description: "Estuche blanco con auriculares bluetooth extraviado cerca del bulevar y Güemes.",
    locationLabel: "Bulevar Gálvez y Güemes",
    lat: -31.6385,
    lng: -60.697,
    photoUrl: image("photo-1590658268037-6bf12165a8df"),
    ageMs: 14 * HOUR,
  },
  {
    type: "LOST",
    title: "Campera de jean azul clásica",
    description: "Olvidada sobre un banco de madera en el sector de juegos del parque.",
    locationLabel: "Parque Federal",
    lat: -31.623,
    lng: -60.702,
    photoUrl: image("photo-1576995853123-5a10305d93c0"),
    ageMs: 1 * DAY,
  },
  {
    type: "LOST",
    title: "Carpeta con apuntes universitarios",
    description: "Carpeta negra con hojas de bioingeniería olvidada en las mesas del comedor de la UNL.",
    locationLabel: "Ciudad Universitaria",
    lat: -31.641,
    lng: -60.671,
    photoUrl: image("photo-1589829545856-d10d557cf95f"),
    ageMs: 3 * DAY,
  },
  {
    type: "LOST",
    title: "Cámara fotográfica compacta",
    description: "Cámara compacta plateada en funda gris olvidada cerca de las barandas del puente.",
    locationLabel: "Puente Colgante",
    lat: -31.6375,
    lng: -60.682,
    photoUrl: image("photo-1526170375885-4d8ecf77b99f"),
    ageMs: 6 * DAY,
  },
  {
    type: "FOUND",
    title: "Caniche blanco con collar rojo",
    description: "Encontrado desorientado frente a la basílica. Está bien alimentado y protegido.",
    locationLabel: "Barrio Guadalupe",
    lat: -31.603,
    lng: -60.678,
    photoUrl: image("photo-1583511655857-d19b40a7a54e"),
    ageMs: 50 * SECOND,
  },
  {
    type: "FOUND",
    title: "Gato naranja en un patio",
    description: "Gatito naranja macho muy sociable que apareció pidiendo comida en un jardín.",
    locationLabel: "Barrio Sargento Cabral",
    lat: -31.619,
    lng: -60.695,
    photoUrl: image("photo-1546182990-dffeafbe841d"),
    ageMs: 8 * MINUTE,
  },
  {
    type: "FOUND",
    title: "Cartera de mano color suela",
    description: "Encontrada sobre el mostrador de un comercio. Se busca a la titular de las credenciales.",
    locationLabel: "Barrio Centro",
    lat: -31.652,
    lng: -60.708,
    photoUrl: image("photo-1584917865442-de89df76afd3"),
    ageMs: 30 * MINUTE,
  },
  {
    type: "FOUND",
    title: "Reloj pulsera deportivo negro",
    description: "Encontrado en el césped del circuito aeróbico del parque del sur.",
    locationLabel: "Parque del Sur",
    lat: -31.662,
    lng: -60.7135,
    photoUrl: image("photo-1523275335684-37898b6baf30"),
    ageMs: 1 * HOUR,
  },
  {
    type: "FOUND",
    title: "Paraguas negro plegable reforzado",
    description: "Quedó guardado en el sector de boleterías luego del evento del fin de semana.",
    locationLabel: "Estación Belgrano",
    lat: -31.637,
    lng: -60.693,
    photoUrl: image("photo-1534447677768-be436bb09401"),
    ageMs: 4 * HOUR,
  },
  {
    type: "FOUND",
    title: "Bufanda tejida mostaza",
    description: "Encontrada sobre una pérgola de la plaza. Está limpia y en perfecto estado.",
    locationLabel: "Plaza España",
    lat: -31.645,
    lng: -60.703,
    photoUrl: image("photo-1608256246200-53e635b5b65f"),
    ageMs: 9 * HOUR,
  },
  {
    type: "FOUND",
    title: "Termo de acero inoxidable con stickers",
    description: "Encontrado sobre una mesa del cantero central en el paseo peatonal.",
    locationLabel: "Paseo Escalante",
    lat: -31.626,
    lng: -60.709,
    photoUrl: image("photo-1517256064527-09c73fc73e38"),
    ageMs: 18 * HOUR,
  },
  {
    type: "FOUND",
    title: "Valija de cabina rígida",
    description: "Encontrada en las inmediaciones del shopping del puerto junto al estacionamiento.",
    locationLabel: "Puerto de Santa Fe",
    lat: -31.65,
    lng: -60.701,
    photoUrl: image("photo-1565557623262-b51c2513a641"),
    ageMs: 1 * DAY,
  },
  {
    type: "FOUND",
    title: "Bicicleta playera rodado 26 verde",
    description: "Encontrada apoyada en la reja perimetral del parque. Se solicita descripción para retirar.",
    locationLabel: "Parque Garay",
    lat: -31.636,
    lng: -60.718,
    photoUrl: image("photo-1485965120184-e220f721d03e"),
    ageMs: 2 * DAY,
  },
  {
    type: "FOUND",
    title: "Mochila escolar con cartuchera",
    description: "Olvidada en los bancos de acceso de la facultad. Contiene útiles y carpeta escolar.",
    locationLabel: "Facultad de Ingeniería Química",
    lat: -31.642,
    lng: -60.706,
    photoUrl: image("photo-1544816155-12df9643f363"),
    ageMs: 5 * DAY,
  },
];

async function main() {
  await prisma.listing.deleteMany({});
  await prisma.category.deleteMany({});

  for (const input of listings) {
    const read = readListing(input);
    const category = read.category
      ? await prisma.category.upsert({
          where: { slug: read.category },
          create: { slug: read.category, label: read.category },
          update: {},
          select: { id: true },
        })
      : null;

    const createdAt = new Date(Date.now() - input.ageMs);

    const created = await prisma.listing.create({
      data: {
        type: input.type,
        title: input.title,
        description: input.description,
        locationLabel: input.locationLabel,
        searchText: listingSearchText({ ...input, tags: read.tags }),
        tags: read.tags,
        category: category ? { connect: { id: category.id } } : undefined,
        locationKind: "POINT",
        lat: input.lat,
        lng: input.lng,
        contactCiphertext: encryptDemoContact("+54 342 555 0101"),
        contactKind: "WHATSAPP",
        photoKey: null,
        photoUrl: input.photoUrl,
        deletionTokenHash: demoTokenHash(),
        createdAt,
        updatedAt: createdAt,
      },
      select: { id: true },
    });

    await prisma.$executeRaw`
      UPDATE listings
      SET geom = ST_GeogFromText(${`SRID=4326;POINT(${input.lng} ${input.lat})`})
      WHERE id = ${created.id}::uuid
    `;
  }

  console.log(`Seeded ${listings.length} local demo listings with photos.`);
}

try {
  await main();
} finally {
  await prisma.$disconnect();
}
