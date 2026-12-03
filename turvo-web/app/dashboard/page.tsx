import type { Metadata } from "next"

import { dashboardWorkspaces } from "@/components/dashboard/dashboard-nav"
import { Badge } from "@/components/ui/badge"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { normalizeRole } from "@/lib/auth-roles"
import { requireSession } from "@/lib/session"

export const metadata: Metadata = {
  title: "Dashboard — Turvo",
  robots: { index: false, follow: false },
}

export default async function DashboardPage() {
  const session = await requireSession()
  const role = normalizeRole(session.user.role)
  const workspace = dashboardWorkspaces[role]
  const firstName = session.user.name.trim().split(" ")[0] || "there"
  const modules = workspace.items.filter(
    (item) => item.href !== "/dashboard"
  )

  return (
    <div className="space-y-8">
      <header>
        <Badge
          variant="outline"
          className="border-pitch/20 bg-pitch/5 px-2.5 text-[0.58rem] font-bold tracking-[0.16em] text-pitch uppercase"
        >
          {workspace.label} workspace
        </Badge>
        <h1 className="mt-4 text-[2rem] leading-[1.05] font-extrabold tracking-[-0.04em] text-ink sm:text-[2.5rem]">
          Welcome back,{" "}
          <span className="font-display text-[1.08em] font-normal italic text-pitch">
            {firstName}.
          </span>
        </h1>
        <p className="mt-2 max-w-[62ch] text-sm leading-6 text-fog">
          {workspace.summary}
        </p>
      </header>

      <div className="grid gap-5 lg:grid-cols-[1fr_320px]">
        <Card className="gap-0 py-0 ring-line">
          <CardHeader className="border-b border-line py-5">
            <CardTitle className="text-base font-semibold text-ink">
              Dashboard modules
            </CardTitle>
            <CardDescription className="text-fog">
              The {role} sections below are scaffolded and will be built next.
            </CardDescription>
          </CardHeader>
          <CardContent className="py-5">
            <ul className="grid gap-2.5 sm:grid-cols-2">
              {modules.map((item) => {
                const Icon = item.icon

                return (
                  <li
                    key={item.href}
                    className="flex items-center gap-3 rounded-xl border border-line bg-cream/60 px-3.5 py-3"
                  >
                    <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-pitch/[0.07] text-pitch">
                      <Icon aria-hidden="true" className="size-4" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold text-ink">
                        {item.label}
                      </span>
                      <span className="block text-[0.7rem] text-fog">
                        Coming soon
                      </span>
                    </span>
                  </li>
                )
              })}
            </ul>
          </CardContent>
        </Card>

        <Card className="gap-0 py-0 ring-line">
          <CardHeader className="border-b border-line py-5">
            <CardTitle className="text-base font-semibold text-ink">
              Signed in as
            </CardTitle>
            <CardDescription className="text-fog">
              Role changes are handled by an administrator.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 py-5">
            <div>
              <p className="text-[0.62rem] font-bold tracking-[0.16em] text-fog uppercase">
                Name
              </p>
              <p className="mt-1 text-sm font-semibold text-ink">
                {session.user.name}
              </p>
            </div>
            <div>
              <p className="text-[0.62rem] font-bold tracking-[0.16em] text-fog uppercase">
                Email
              </p>
              <p className="mt-1 truncate text-sm font-medium text-ink">
                {session.user.email}
              </p>
            </div>
            <div>
              <p className="text-[0.62rem] font-bold tracking-[0.16em] text-fog uppercase">
                Role
              </p>
              <p className="mt-1 text-sm font-semibold text-ink capitalize">
                {role}
              </p>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
