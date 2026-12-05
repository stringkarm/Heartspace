const authDestinations = [
  "/community",
  "/companion",
  "/match-buddy",
  "/journal",
  "/check-in",
  "/settings",
  "/auth",
  "/auth/reset",
] as const;

export function getSafeAuthDestination(value: unknown) {
  return typeof value === "string" && authDestinations.find((destination) => destination === value)
    ? value
    : "/community";
}

function getAuthSiteOrigin() {
  const configuredSiteUrl = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  const isHostedDeployment = Boolean(process.env.VERCEL_ENV);
  if (configuredSiteUrl) {
    const configuredUrl = new URL(configuredSiteUrl);
    const isLocalhost = ["localhost", "127.0.0.1", "::1"].includes(configuredUrl.hostname);
    if (!isHostedDeployment || !isLocalhost) return configuredUrl.origin;
  }
  return isHostedDeployment
    ? "https://heartspace-nu.vercel.app"
    : "http://localhost:3000";
}

export function getAuthCallbackUrl(destination: unknown) {
  const callbackUrl = new URL("/auth/confirm", getAuthSiteOrigin());
  callbackUrl.searchParams.set("next", getSafeAuthDestination(destination));
  return callbackUrl.toString();
}
