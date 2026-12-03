import type { Metadata } from "next"

import { DashboardShell } from "@/components/dashboard/dashboard-shell"
import { normalizeRole } from "@/lib/auth-roles"
import { requireSession } from "@/lib/session"

export const metadata: Metadata = {
  title: "Dashboard — Turvo",
  robots: { index: false, follow: false },
}

export default async function DashboardLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const session = await requireSession("/dashboard")

  return (
    <DashboardShell
      user={{
        name: session.user.name,
        email: session.user.email,
        image: session.user.image,
        role: normalizeRole(session.user.role),
      }}
    >
      {children}
    </DashboardShell>
  )
}
