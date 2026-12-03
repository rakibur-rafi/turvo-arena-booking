import { headers } from "next/headers"
import { redirect } from "next/navigation"

import { auth } from "@/lib/auth"
import { normalizeRole, type Role } from "@/lib/auth-roles"

export async function getServerSession() {
  return auth.api.getSession({ headers: await headers() })
}

/**
 * Authoritative server-side guard. Every protected route must call this (or
 * `requireRole`) before reading or mutating data.
 */
export async function requireSession(nextPath = "/dashboard") {
  const session = await getServerSession()

  if (!session) {
    redirect(`/login?next=${encodeURIComponent(nextPath)}`)
  }

  return session
}

export async function requireRole(
  allowed: Role | readonly Role[],
  nextPath = "/dashboard"
) {
  const session = await requireSession(nextPath)
  const role = normalizeRole(session.user.role)
  const allowedRoles = Array.isArray(allowed) ? allowed : [allowed]

  if (!allowedRoles.includes(role)) {
    redirect("/dashboard")
  }

  return { session, role }
}
