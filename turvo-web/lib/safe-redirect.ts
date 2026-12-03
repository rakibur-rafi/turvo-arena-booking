/**
 * Only allow same-origin, absolute paths. Rejects protocol-relative URLs,
 * absolute URLs, and anything else that could become an open redirect.
 */
export function safeRedirectPath(value: unknown, fallback = "/dashboard"): string {
  if (typeof value !== "string") {
    return fallback
  }

  if (!value.startsWith("/") || value.startsWith("//")) {
    return fallback
  }

  return value
}
