import type { Metadata } from "next"

import { AuthShell } from "@/components/auth/auth-shell"
import { LoginForm } from "@/components/auth/login-form"
import { safeRedirectPath } from "@/lib/safe-redirect"

export const metadata: Metadata = {
  title: "Log in — Turvo",
  description:
    "Log in to Turvo to manage your arena bookings, saved venues, and open slots.",
}

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string | string[] }>
}) {
  const params = await searchParams
  const next = safeRedirectPath(
    Array.isArray(params.next) ? params.next[0] : params.next
  )

  return (
    <AuthShell>
      <LoginForm next={next} />
    </AuthShell>
  )
}
