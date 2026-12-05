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

function getAuthSiteOrigin() {
  const configuredSiteUrl = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  const isProduction = process.env.VERCEL_ENV === "production";
  const isLocalhost = configuredSiteUrl
    ? ["localhost", "127.0.0.1", "::1"].includes(new URL(configuredSiteUrl).hostname)
    : false;
  const siteUrl = isProduction && (!configuredSiteUrl || isLocalhost)
    ? "https://heartspace-nu.vercel.app"
    : configuredSiteUrl ?? "http://localhost:3000";

  return new URL(siteUrl).origin;
}

export function getAuthCallbackUrl(destination: unknown) {
  const callbackUrl = new URL("/auth/confirm", getAuthSiteOrigin());
  callbackUrl.searchParams.set("next", getSafeAuthDestination(destination));
  return callbackUrl.toString();
}
