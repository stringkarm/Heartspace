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
  const vercelProductionHost = process.env.VERCEL_ENV === "production"
    ? process.env.VERCEL_PROJECT_PRODUCTION_URL ?? process.env.VERCEL_URL
    : undefined;
  const callbackUrl = new URL(
    "/auth/confirm",
    vercelProductionHost
      ? `https://${vercelProductionHost}`
      : process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000",
  );
  callbackUrl.searchParams.set("next", getSafeAuthDestination(destination));
  return callbackUrl.toString();
}
