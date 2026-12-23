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

type ListingPlaceholderProps = {
  category?: string | null;
  type: "LOST" | "FOUND";
  variant?: "card" | "story";
};

export function ListingPlaceholder({
  category,
  type,
  variant = "card",
}: ListingPlaceholderProps) {
  if (variant === "story") {
    return (
      <div className="relative flex h-full w-full flex-col items-center justify-center bg-neutral-900 p-6 text-white select-none">
        <div className="relative z-10 flex flex-col items-center gap-3">
          <div className="flex size-20 items-center justify-center rounded-card border border-white/20 bg-white/10 text-white sm:size-24">
            <PlaceholderIcon kind={placeholderKind(category)} />
          </div>
          <span className="rounded-full border border-white/20 bg-black/70 px-3.5 py-1 text-xs font-semibold uppercase tracking-wider text-white">
            Sin foto
          </span>
        </div>
      </div>
    );
  }

  const typeClasses =
    type === "LOST"
      ? "bg-lost-soft text-lost"
      : "bg-found-soft text-found";

  return (
    <div
      className={`flex h-full w-full flex-col items-center justify-center pb-8 gap-1.5 sm:gap-2 ${typeClasses}`}
    >
      <PlaceholderIcon kind={placeholderKind(category)} />
      <span className="text-xs font-semibold uppercase tracking-wide">
        Sin foto
      </span>
    </div>
  );
}
