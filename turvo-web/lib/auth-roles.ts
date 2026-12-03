export const ROLES = ["customer", "owner", "admin"] as const

export type Role = (typeof ROLES)[number]

export function isRole(value: unknown): value is Role {
  return (
    typeof value === "string" && (ROLES as readonly string[]).includes(value)
  )
}

/**
 * Better Auth stores `role` as a free-form string. Treat anything unexpected
 * as the least-privileged role instead of widening access.
 */
export function normalizeRole(value: unknown): Role {
  return isRole(value) ? value : "customer"
}
