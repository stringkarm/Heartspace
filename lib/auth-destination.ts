const authDestinations = [
  "/community",
  "/companion",
  "/journal",
  "/check-in",
  "/settings",
  "/auth/reset",
] as const;

export function getSafeAuthDestination(value: unknown) {
  return typeof value === "string" && authDestinations.find((destination) => destination === value)
    ? value
    : "/community";
}
