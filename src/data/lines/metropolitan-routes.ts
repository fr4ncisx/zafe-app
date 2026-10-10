export type MetropolitanSector =
  | "ALL"
  | "SANTA_FE_CIUDAD"
  | "SANTO_TOME_SAUCE_VIEJO"
  | "SANTA_FE_PARANA"
  | "LA_COSTA"
  | "RECREO_MONTE_VERA";

export type MetropolitanRoute = {
  id: string;
  name: string;
  shortName: string;
  sector: MetropolitanSector;
  sectorLabel: string;
  color: string;
  path: [number, number][];
};

export const METROPOLITAN_ROUTES: MetropolitanRoute[] = [
  {
    id: "linea-1",
    name: "Línea 1 (Santa Fe Norte - Sur)",
    shortName: "Línea 1",
    sector: "SANTA_FE_CIUDAD",
    sectorLabel: "Santa Fe Ciudad",
    color: "#4f46e5",
    path: [
      [-60.695, -31.592],
      [-60.697, -31.609],
      [-60.701, -31.625],
      [-60.705, -31.642],
      [-60.711, -31.658],
      [-60.716, -31.669],
    ],
  },
  {
    id: "linea-2-urbana",
    name: "Línea 2 Urbana (Barrio El Pozo - Centro)",
    shortName: "Línea 2 Urbana",
    sector: "SANTA_FE_CIUDAD",
    sectorLabel: "Santa Fe Ciudad",
    color: "#7c3aed",
    path: [
      [-60.662, -31.639],
      [-60.679, -31.642],
      [-60.694, -31.645],
      [-60.705, -31.648],
      [-60.712, -31.652],
    ],
  },
  {
    id: "linea-3",
    name: "Línea 3 (Las Flores - Centro)",
    shortName: "Línea 3",
    sector: "SANTA_FE_CIUDAD",
    sectorLabel: "Santa Fe Ciudad",
    color: "#9333ea",
    path: [
      [-60.732, -31.603],
      [-60.725, -31.618],
      [-60.718, -31.632],
      [-60.708, -31.645],
      [-60.704, -31.653],
    ],
  },
  {
    id: "linea-4",
    name: "Línea 4 (Nueva Pompeya - Centro)",
    shortName: "Línea 4",
    sector: "SANTA_FE_CIUDAD",
    sectorLabel: "Santa Fe Ciudad",
    color: "#2563eb",
    path: [
      [-60.718, -31.595],
      [-60.71, -31.62],
      [-60.707, -31.645],
      [-60.715, -31.662],
    ],
  },
  {
    id: "linea-5",
    name: "Línea 5 (Guadalupe - Centro)",
    shortName: "Línea 5",
    sector: "SANTA_FE_CIUDAD",
    sectorLabel: "Santa Fe Ciudad",
    color: "#c026d3",
    path: [
      [-60.681, -31.595],
      [-60.686, -31.612],
      [-60.695, -31.628],
      [-60.704, -31.643],
      [-60.711, -31.655],
    ],
  },
  {
    id: "linea-8",
    name: "Línea 8 (Guadalupe Oeste - Centro)",
    shortName: "Línea 8",
    sector: "SANTA_FE_CIUDAD",
    sectorLabel: "Santa Fe Ciudad",
    color: "#0284c7",
    path: [
      [-60.685, -31.585],
      [-60.69, -31.615],
      [-60.694, -31.638],
      [-60.706, -31.648],
    ],
  },
  {
    id: "linea-9",
    name: "Línea 9 (Favaloro - Puerto)",
    shortName: "Línea 9",
    sector: "SANTA_FE_CIUDAD",
    sectorLabel: "Santa Fe Ciudad",
    color: "#db2777",
    path: [
      [-60.728, -31.598],
      [-60.719, -31.615],
      [-60.712, -31.631],
      [-60.703, -31.644],
      [-60.697, -31.651],
    ],
  },
  {
    id: "linea-10",
    name: "Línea 10 (Cabaña Leiva - Centro)",
    shortName: "Línea 10",
    sector: "SANTA_FE_CIUDAD",
    sectorLabel: "Santa Fe Ciudad",
    color: "#ea580c",
    path: [
      [-60.702, -31.575],
      [-60.704, -31.595],
      [-60.706, -31.615],
      [-60.707, -31.635],
      [-60.708, -31.649],
      [-60.714, -31.659],
    ],
  },
  {
    id: "linea-11",
    name: "Línea 11 (Las Delicias - Candioti)",
    shortName: "Línea 11",
    sector: "SANTA_FE_CIUDAD",
    sectorLabel: "Santa Fe Ciudad",
    color: "#0d9488",
    path: [
      [-60.722, -31.58],
      [-60.711, -31.612],
      [-60.706, -31.642],
      [-60.692, -31.645],
    ],
  },
  {
    id: "linea-13",
    name: "Línea 13 (Cabaña Leiva - Puerto)",
    shortName: "Línea 13",
    sector: "SANTA_FE_CIUDAD",
    sectorLabel: "Santa Fe Ciudad",
    color: "#16a34a",
    path: [
      [-60.708, -31.572],
      [-60.725, -31.615],
      [-60.715, -31.645],
      [-60.698, -31.652],
    ],
  },
  {
    id: "linea-14",
    name: "Línea 14 (Candioti - Centro)",
    shortName: "Línea 14",
    sector: "SANTA_FE_CIUDAD",
    sectorLabel: "Santa Fe Ciudad",
    color: "#d97706",
    path: [
      [-60.686, -31.633],
      [-60.694, -31.639],
      [-60.703, -31.645],
      [-60.711, -31.652],
      [-60.716, -31.661],
    ],
  },
  {
    id: "linea-15",
    name: "Línea 15 (Yapeyú - Centro)",
    shortName: "Línea 15",
    sector: "SANTA_FE_CIUDAD",
    sectorLabel: "Santa Fe Ciudad",
    color: "#ca8a04",
    path: [
      [-60.735, -31.589],
      [-60.726, -31.608],
      [-60.717, -31.626],
      [-60.709, -31.643],
      [-60.707, -31.654],
    ],
  },
  {
    id: "linea-16",
    name: "Línea 16 (Costanera - UTN - Centro)",
    shortName: "Línea 16",
    sector: "SANTA_FE_CIUDAD",
    sectorLabel: "Santa Fe Ciudad",
    color: "#65a30d",
    path: [
      [-60.678, -31.615],
      [-60.684, -31.628],
      [-60.695, -31.639],
      [-60.704, -31.647],
      [-60.712, -31.655],
    ],
  },
  {
    id: "linea-18",
    name: "Línea 18 (Santa Rosa de Lima - Centro)",
    shortName: "Línea 18",
    sector: "SANTA_FE_CIUDAD",
    sectorLabel: "Santa Fe Ciudad",
    color: "#059669",
    path: [
      [-60.734, -31.642],
      [-60.725, -31.645],
      [-60.716, -31.648],
      [-60.708, -31.651],
      [-60.705, -31.658],
    ],
  },
  {
    id: "linea-20",
    name: "Línea 20 (Santa Rosa de Lima - Centro)",
    shortName: "Línea 20",
    sector: "SANTA_FE_CIUDAD",
    sectorLabel: "Santa Fe Ciudad",
    color: "#0891b2",
    path: [
      [-60.73, -31.635],
      [-60.72, -31.645],
      [-60.705, -31.65],
      [-60.695, -31.648],
    ],
  },
  {
    id: "linea-21",
    name: "Línea 21 (Loyola Norte - Candioti Sur)",
    shortName: "Línea 21",
    sector: "SANTA_FE_CIUDAD",
    sectorLabel: "Santa Fe Ciudad",
    color: "#475569",
    path: [
      [-60.735, -31.578],
      [-60.715, -31.618],
      [-60.702, -31.645],
      [-60.69, -31.646],
    ],
  },
  {
    id: "linea-c-verde",
    name: "Línea C Verde (Santa Fe - Santo Tomé - Sauce Viejo)",
    shortName: "Línea C Verde",
    sector: "SANTO_TOME_SAUCE_VIEJO",
    sectorLabel: "Santo Tomé / Sauce Viejo",
    color: "#16a34a",
    path: [
      [-60.7045, -31.642],
      [-60.713, -31.649],
      [-60.725, -31.652],
      [-60.738, -31.655],
      [-60.751, -31.658],
      [-60.763, -31.664],
      [-60.769, -31.673],
      [-60.776, -31.685],
      [-60.785, -31.702],
      [-60.793, -31.719],
      [-60.805, -31.738],
      [-60.814, -31.755],
    ],
  },
  {
    id: "linea-c-negra",
    name: "Línea C Negra (Santa Fe - Santo Tomé por Richieri)",
    shortName: "Línea C Negra",
    sector: "SANTO_TOME_SAUCE_VIEJO",
    sectorLabel: "Santo Tomé / Sauce Viejo",
    color: "#1e293b",
    path: [
      [-60.7045, -31.642],
      [-60.725, -31.652],
      [-60.751, -31.658],
      [-60.763, -31.664],
      [-60.758, -31.675],
      [-60.754, -31.688],
      [-60.749, -31.697],
    ],
  },
  {
    id: "linea-c-azul",
    name: "Línea C Azul (Santa Fe - Santo Tomé por Tanque)",
    shortName: "Línea C Azul",
    sector: "SANTO_TOME_SAUCE_VIEJO",
    sectorLabel: "Santo Tomé / Sauce Viejo",
    color: "#2563eb",
    path: [
      [-60.7045, -31.642],
      [-60.725, -31.652],
      [-60.751, -31.658],
      [-60.763, -31.664],
      [-60.772, -31.669],
      [-60.781, -31.676],
      [-60.788, -31.685],
    ],
  },
  {
    id: "linea-c-roja",
    name: "Línea C Roja (Santa Fe - Santo Tomé por Av. Luján)",
    shortName: "Línea C Roja",
    sector: "SANTO_TOME_SAUCE_VIEJO",
    sectorLabel: "Santo Tomé / Sauce Viejo",
    color: "#dc2626",
    path: [
      [-60.7045, -31.642],
      [-60.725, -31.652],
      [-60.751, -31.658],
      [-60.763, -31.664],
      [-60.769, -31.674],
      [-60.774, -31.686],
      [-60.779, -31.696],
    ],
  },
  {
    id: "linea-2-costa",
    name: "Línea 2 a la Costa (Santa Fe - Colastiné - Rincón)",
    shortName: "Línea 2 (La Costa)",
    sector: "LA_COSTA",
    sectorLabel: "La Costa",
    color: "#0284c7",
    path: [
      [-60.708, -31.648],
      [-60.692, -31.644],
      [-60.675, -31.641],
      [-60.654, -31.637],
      [-60.632, -31.632],
      [-60.618, -31.624],
      [-60.606, -31.611],
      [-60.594, -31.597],
      [-60.584, -31.583],
    ],
  },
  {
    id: "linea-continental-costa",
    name: "Continental Costa (Santa Fe - Rincón - Arroyo Leyes)",
    shortName: "Continental Costa",
    sector: "LA_COSTA",
    sectorLabel: "La Costa",
    color: "#0d9488",
    path: [
      [-60.7045, -31.642],
      [-60.675, -31.641],
      [-60.632, -31.632],
      [-60.606, -31.611],
      [-60.584, -31.583],
      [-60.573, -31.564],
      [-60.562, -31.545],
      [-60.551, -31.528],
    ],
  },
  {
    id: "linea-recreo",
    name: "Línea Recreo (Santa Fe - Recreo por Ruta 11)",
    shortName: "Línea Recreo",
    sector: "RECREO_MONTE_VERA",
    sectorLabel: "Recreo / Monte Vera",
    color: "#0891b2",
    path: [
      [-60.7045, -31.642],
      [-60.715, -31.625],
      [-60.724, -31.602],
      [-60.729, -31.574],
      [-60.732, -31.542],
      [-60.736, -31.511],
      [-60.741, -31.489],
    ],
  },
  {
    id: "linea-continental-monte-vera",
    name: "Continental Monte Vera (Santa Fe - Monte Vera)",
    shortName: "Continental Monte Vera",
    sector: "RECREO_MONTE_VERA",
    sectorLabel: "Recreo / Monte Vera",
    color: "#0284c7",
    path: [
      [-60.7045, -31.642],
      [-60.705, -31.621],
      [-60.703, -31.596],
      [-60.698, -31.568],
      [-60.691, -31.541],
      [-60.684, -31.521],
    ],
  },
  {
    id: "linea-fluviales",
    name: "Línea Fluviales (Santa Fe - Túnel Subfluvial - Paraná)",
    shortName: "Línea Fluviales",
    sector: "SANTA_FE_PARANA",
    sectorLabel: "Santa Fe / Paraná",
    color: "#2563eb",
    path: [
      [-60.7065, -31.6425],
      [-60.6865, -31.6428],
      [-60.672, -31.6385],
      [-60.638, -31.636],
      [-60.596, -31.674],
      [-60.528, -31.705],
      [-60.518, -31.741],
    ],
  },
  {
    id: "linea-etacer",
    name: "Línea ETACER (Santa Fe - Túnel Subfluvial - Paraná Casa de Gobierno)",
    shortName: "Línea ETACER",
    sector: "SANTA_FE_PARANA",
    sectorLabel: "Santa Fe / Paraná",
    color: "#dc2626",
    path: [
      [-60.7065, -31.6425],
      [-60.687, -31.643],
      [-60.6715, -31.638],
      [-60.638, -31.636],
      [-60.596, -31.674],
      [-60.528, -31.705],
      [-60.531, -31.732],
    ],
  },
];

export const METROPOLITAN_SECTORS: { id: MetropolitanSector; label: string }[] = [
  { id: "ALL", label: "Todas las zonas" },
  { id: "SANTA_FE_CIUDAD", label: "Locales (Santa Fe Capital)" },
  { id: "SANTO_TOME_SAUCE_VIEJO", label: "Interurbanas Santo Tomé / Santa Fe (Línea C)" },
  { id: "SANTA_FE_PARANA", label: "Interurbanas Santa Fe / Paraná (Fluviales - ETACER)" },
  { id: "LA_COSTA", label: "Interurbanas La Costa (Rincón / Colastiné)" },
  { id: "RECREO_MONTE_VERA", label: "Interurbanas Norte (Recreo / Monte Vera)" },
];

export function getRoutesBySector(sector: MetropolitanSector): MetropolitanRoute[] {
  if (sector === "ALL") return METROPOLITAN_ROUTES;
  return METROPOLITAN_ROUTES.filter((route) => route.sector === sector);
}

export function findRouteById(id: string): MetropolitanRoute | undefined {
  return METROPOLITAN_ROUTES.find((route) => route.id === id);
}

export function getRouteCentroid(route: MetropolitanRoute): { lat: number; lng: number } {
  if (route.path.length === 0) return { lat: -31.6333, lng: -60.7 };
  const midIndex = Math.floor(route.path.length / 2);
  const [lng, lat] = route.path[midIndex];
  return { lat, lng };
}
