import {
  Bike,
  Briefcase,
  CircleHelp,
  FileText,
  KeyRound,
  Package,
  PawPrint,
  Smartphone,
  WalletCards,
} from "lucide-react";

import { NoPhotoIcon } from "@/components/brand/icons";

type ListingPlaceholderProps = {
  category?: string | null;
  type: "LOST" | "FOUND";
};

const CATEGORY_ICONS = [
  { terms: ["mascota", "perro", "gato", "animal"], kind: "pet" },
  { terms: ["bicicleta", "bici"], kind: "bike" },
  { terms: ["llave", "llavero"], kind: "key" },
  { terms: ["cartera", "billetera", "monedero"], kind: "wallet" },
  { terms: ["celular", "telefono", "teléfono", "móvil", "movil"], kind: "phone" },
  { terms: ["documento", "dni", "papel", "libreta"], kind: "document" },
  { terms: ["mochila", "bolso", "valija", "maleta"], kind: "bag" },
  { terms: ["paquete", "caja"], kind: "package" },
] as const;

type PlaceholderKind =
  | "pet"
  | "bike"
  | "key"
  | "wallet"
  | "phone"
  | "document"
  | "bag"
  | "package"
  | "unknown"
  | "empty";

function normalize(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("es-AR");
}

export function placeholderKind(category?: string | null): PlaceholderKind {
  const normalized = normalize(category ?? "");
  return (
    CATEGORY_ICONS.find(({ terms }) =>
      terms.some((term) => normalized.includes(normalize(term))),
    )?.kind ?? (normalized ? "unknown" : "empty")
  );
}

function PlaceholderIcon({ kind }: { kind: PlaceholderKind }) {
  const iconClass = "h-8 w-8 sm:h-12 sm:w-12";
  switch (kind) {
    case "pet":
      return <PawPrint className={iconClass} strokeWidth={1.5} />;
    case "bike":
      return <Bike className={iconClass} strokeWidth={1.5} />;
    case "key":
      return <KeyRound className={iconClass} strokeWidth={1.5} />;
    case "wallet":
      return <WalletCards className={iconClass} strokeWidth={1.5} />;
    case "phone":
      return <Smartphone className={iconClass} strokeWidth={1.5} />;
    case "document":
      return <FileText className={iconClass} strokeWidth={1.5} />;
    case "bag":
      return <Briefcase className={iconClass} strokeWidth={1.5} />;
    case "package":
      return <Package className={iconClass} strokeWidth={1.5} />;
    case "unknown":
      return <CircleHelp className={iconClass} strokeWidth={1.5} />;
    default:
      return <NoPhotoIcon className={iconClass} />;
  }
}

export function ListingPlaceholder({
  category,
  type,
}: ListingPlaceholderProps) {
  const typeClasses =
    type === "LOST"
      ? "bg-perdido-soft text-perdido"
      : "bg-encontrado-soft text-encontrado";

  return (
    <div
      className={`flex h-full w-full flex-col items-center justify-start pt-12 sm:pt-16 pb-20 gap-1 sm:gap-2 ${typeClasses}`}
    >
      <PlaceholderIcon kind={placeholderKind(category)} />
      <span className="text-[10px] sm:text-xs font-semibold uppercase tracking-wide opacity-80">
        Sin foto
      </span>
    </div>
  );
}
