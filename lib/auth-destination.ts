const authDestinations = [
  "/community",
  "/companion",
  "/match-buddy",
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

export function getAuthCallbackUrl(destination: unknown) {
  const callbackUrl = new URL(
    "/auth/confirm",
    process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000",
  );
  callbackUrl.searchParams.set("next", getSafeAuthDestination(destination));
  return callbackUrl.toString();
}
