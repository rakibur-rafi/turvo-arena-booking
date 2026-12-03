"use client"

import { useState } from "react"
import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import {
  ChevronsUpDown,
  Loader2,
  LogOut,
  Menu,
  UserRound,
} from "lucide-react"

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { buttonVariants } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  Sheet,
  SheetContent,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet"
import { dashboardWorkspaces } from "@/components/dashboard/dashboard-nav"
import { signOut } from "@/lib/auth-client"
import type { Role } from "@/lib/auth-roles"
import { getInitials } from "@/lib/initials"
import { cn } from "@/lib/utils"

type DashboardUser = {
  name: string
  email: string
  role: Role
  image?: string | null
}

function WorkspaceSidebar({
  user,
  onNavigate,
  className,
}: {
  user: DashboardUser
  onNavigate?: () => void
  className?: string
}) {
  const pathname = usePathname()
  const router = useRouter()
  const [isSigningOut, setIsSigningOut] = useState(false)
  const workspace = dashboardWorkspaces[user.role]
  const displayName = user.name.trim() || user.email
  const initials = getInitials(displayName)

  async function handleSignOut() {
    if (isSigningOut) {
      return
    }

    setIsSigningOut(true)

    try {
      await signOut()
      router.replace("/")
      router.refresh()
    } finally {
      setIsSigningOut(false)
    }
  }

  return (
    <div className={cn("flex h-full flex-col bg-ink text-cream", className)}>
      <div className="border-b border-white/10 p-5 pr-12">
        <p className="text-[0.58rem] font-bold tracking-[0.22em] text-white/35 uppercase">
          Workspace
        </p>
        <p className="mt-2 font-heading text-lg font-semibold tracking-[-0.01em] text-cream">
          {workspace.label}
        </p>
        <p className="mt-1 text-xs leading-5 text-white/45">
          {workspace.summary}
        </p>
      </div>

      <nav aria-label="Dashboard" className="flex-1 overflow-y-auto p-3">
        <p className="px-2 pb-2 text-[0.58rem] font-bold tracking-[0.18em] text-white/30 uppercase">
          {workspace.navLabel}
        </p>
        <ul className="space-y-0.5">
          {workspace.items.map((item) => {
            const Icon = item.icon
            const active =
              item.href === "/dashboard"
                ? pathname === "/dashboard"
                : pathname === item.href ||
                  pathname.startsWith(`${item.href}/`)

            if (!item.available) {
              return (
                <li key={item.href}>
                  <span
                    aria-disabled="true"
                    className="flex cursor-not-allowed items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium text-white/35"
                  >
                    <Icon aria-hidden="true" className="size-4" />
                    {item.label}
                    <Badge
                      variant="secondary"
                      className="ml-auto bg-white/10 px-1.5 text-[0.55rem] tracking-[0.1em] text-white/50 uppercase"
                    >
                      Soon
                    </Badge>
                  </span>
                </li>
              )
            }

            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  onClick={onNavigate}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors focus-visible:ring-2 focus-visible:ring-lime/70 focus-visible:outline-none",
                    active
                      ? "bg-lime text-ink"
                      : "text-white/65 hover:bg-white/5 hover:text-cream"
                  )}
                >
                  <Icon aria-hidden="true" className="size-4" />
                  {item.label}
                </Link>
              </li>
            )
          })}
        </ul>
      </nav>

      <div className="border-t border-white/10 p-3">
        <DropdownMenu>
          <DropdownMenuTrigger className="flex w-full items-center gap-3 rounded-xl border border-white/10 bg-white/5 p-2.5 text-left transition-colors hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-lime/70 focus-visible:outline-none">
            <Avatar className="size-9 after:border-white/20">
              {user.image ? <AvatarImage src={user.image} alt="" /> : null}
              <AvatarFallback className="bg-lime text-xs font-bold text-ink">
                {initials}
              </AvatarFallback>
            </Avatar>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-semibold text-cream">
                {displayName}
              </span>
              <span className="block truncate text-[0.7rem] text-white/45">
                {user.email}
              </span>
            </span>
            <ChevronsUpDown
              aria-hidden="true"
              className="size-4 shrink-0 text-white/40"
            />
          </DropdownMenuTrigger>
          <DropdownMenuContent
            side="top"
            align="start"
            sideOffset={8}
            className="w-60"
          >
            <div className="px-2 py-1.5 text-xs text-muted-foreground">
              {workspace.label} account
            </div>
            <DropdownMenuSeparator />
            <DropdownMenuItem render={<Link href="/profile" />}>
              <UserRound aria-hidden="true" />
              My profile
            </DropdownMenuItem>
            <DropdownMenuItem
              variant="destructive"
              disabled={isSigningOut}
              onClick={handleSignOut}
            >
              {isSigningOut ? (
                <Loader2 aria-hidden="true" className="animate-spin" />
              ) : (
                <LogOut aria-hidden="true" />
              )}
              {isSigningOut ? "Logging out…" : "Log out"}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </div>
  )
}

export function DashboardShell({
  user,
  children,
}: {
  user: DashboardUser
  children: React.ReactNode
}) {
  const [isMobileNavOpen, setIsMobileNavOpen] = useState(false)
  const workspace = dashboardWorkspaces[user.role]

  return (
    <div className="min-h-svh bg-cream pt-[76px]">
      <div className="flex">
        <aside className="sticky top-[76px] hidden h-[calc(100svh-76px)] w-[272px] shrink-0 lg:block">
          <WorkspaceSidebar user={user} className="w-full" />
        </aside>

        <div className="min-w-0 flex-1">
          <div className="sticky top-[76px] z-30 flex items-center gap-3 border-b border-line bg-cream/95 px-5 py-3 backdrop-blur lg:hidden">
            <Sheet open={isMobileNavOpen} onOpenChange={setIsMobileNavOpen}>
              <SheetTrigger
                aria-label="Open dashboard navigation"
                className={cn(
                  buttonVariants({ variant: "outline", size: "icon" }),
                  "size-10 rounded-full border-line bg-white"
                )}
              >
                <Menu aria-hidden="true" className="size-5" />
              </SheetTrigger>
              <SheetContent
                side="left"
                className="w-[280px] gap-0 border-r-0 bg-ink p-0 text-cream"
              >
                <SheetTitle className="sr-only">
                  Dashboard navigation
                </SheetTitle>
                <WorkspaceSidebar
                  user={user}
                  onNavigate={() => setIsMobileNavOpen(false)}
                />
              </SheetContent>
            </Sheet>
            <p className="min-w-0 truncate text-sm font-semibold text-ink">
              {workspace.label} workspace
            </p>
          </div>

          <div className="mx-auto w-full max-w-[1080px] px-5 py-8 sm:px-8 lg:px-10 lg:py-10">
            {children}
          </div>
        </div>
      </div>
    </div>
  )
}
