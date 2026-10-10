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
    const isLost = type === "LOST";
    return (
      <div className="relative flex h-full w-full flex-col items-center justify-center p-6 bg-neutral-900 text-white select-none">
        <div
          className={`absolute inset-0 opacity-25 ${
            isLost
              ? "bg-radial-[circle_at_center,_var(--color-perdido)_0%,_transparent_70%]"
              : "bg-radial-[circle_at_center,_var(--color-encontrado)_0%,_transparent_70%]"
          }`}
        />
        <div className="relative z-1 flex flex-col items-center gap-3">
          <div
            className={`flex size-20 sm:size-24 items-center justify-center rounded-3xl border border-white/15 bg-white/10 backdrop-blur-md shadow-lg ${
              isLost ? "text-perdido-light" : "text-encontrado-light"
            }`}
          >
            <PlaceholderIcon kind={placeholderKind(category)} />
          </div>
          <span className="rounded-full border border-white/20 bg-black/40 px-3.5 py-1 text-xs font-semibold uppercase tracking-wider text-white/90 backdrop-blur-sm shadow-sm">
            Sin foto
          </span>
        </div>
      </div>
    );
  }

  const typeClasses =
    type === "LOST"
      ? "bg-perdido-soft text-perdido"
      : "bg-encontrado-soft text-encontrado";

  return (
    <div
      className={`flex h-full w-full flex-col items-center justify-center pb-8 gap-1.5 sm:gap-2 ${typeClasses}`}
    >
      <PlaceholderIcon kind={placeholderKind(category)} />
      <span className="text-[10px] sm:text-xs font-semibold uppercase tracking-wide opacity-80">
        Sin foto
      </span>
    </div>
  );
}
