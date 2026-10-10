export type UserSummary = {
  displayName: string;
  email: string | null;
};

export function formatDisplayName(
  fullName?: string | null,
  email?: string | null,
): string {
  if (fullName && fullName.trim().length > 0) {
    const parts = fullName.trim().split(/\s+/).filter(Boolean);
    if (parts.length === 1) {
      return parts[0] ?? "Mi cuenta";
    }
    const firstName = parts[0] ?? "";
    const lastName = parts[parts.length - 1] ?? "";
    const initial = lastName.charAt(0).toUpperCase();
    return `${firstName} ${initial}.`;
  }

  if (email && email.trim().length > 0) {
    const handle = email.trim().split("@")[0] ?? "";
    const cleanHandle = handle.replace(/[0-9_\-+.]+/g, " ").trim();
    const handleParts = cleanHandle.split(/\s+/).filter(Boolean);
    if (handleParts.length >= 2) {
      const first =
        (handleParts[0]?.charAt(0).toUpperCase() ?? "") +
        (handleParts[0]?.slice(1).toLowerCase() ?? "");
      const last = handleParts[handleParts.length - 1]?.charAt(0).toUpperCase() ?? "";
      return `${first} ${last}.`;
    }
    if (handleParts.length === 1) {
      const single = handleParts[0] ?? "";
      return single.charAt(0).toUpperCase() + single.slice(1).toLowerCase();
    }
    return handle || "Mi cuenta";
  }

  return "Mi cuenta";
}
