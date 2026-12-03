"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import {
  ArrowUpRight,
  ChevronDown,
  ChevronRight,
  Goal,
  LayoutDashboard,
  Loader2,
  LogOut,
  Menu,
  UserRound,
  X,
} from "lucide-react"

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { normalizeRole } from "@/lib/auth-roles"
import { signOut, useSession } from "@/lib/auth-client"
import { getInitials } from "@/lib/initials"
import { cn } from "@/lib/utils"

const navLinks = [
  { label: "Home", href: "/" },
  { label: "Arenas", href: "/arenas" },
  { label: "How it works", href: "/#how-it-works" },
  { label: "For owners", href: "/owners" },
] as const

function isActiveLink(href: string, pathname: string) {
  if (href.includes("#")) {
    return false
  }

  return href === "/" ? pathname === "/" : pathname.startsWith(href)
}

const navLinkStyles =
  "group relative block rounded-full px-4 py-2 text-[0.82rem] font-medium transition-colors duration-200 focus-visible:ring-2 focus-visible:ring-lime/70 focus-visible:outline-none"

export function Navbar() {
  const pathname = usePathname()
  const router = useRouter()
  const { data: session, isPending } = useSession()
  const [isOpen, setIsOpen] = useState(false)
  const [isScrolled, setIsScrolled] = useState(false)
  const [isSigningOut, setIsSigningOut] = useState(false)

  const user = session?.user
  const displayName = user?.name?.trim() || user?.email || "Player"
  const firstName = displayName.split(" ")[0] || displayName
  const initials = getInitials(displayName)
  const role = normalizeRole(user?.role)
  const isAuthPage = pathname === "/login" || pathname === "/signup"
  const isSolid = isScrolled || isOpen || isAuthPage || pathname.startsWith("/dashboard")

  useEffect(() => {
    const onScroll = () => setIsScrolled(window.scrollY > 12)

    onScroll()
    window.addEventListener("scroll", onScroll, { passive: true })

    return () => window.removeEventListener("scroll", onScroll)
  }, [])

  useEffect(() => {
    if (!isOpen) {
      return
    }

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsOpen(false)
      }
    }

    window.addEventListener("keydown", onKeyDown)

    return () => window.removeEventListener("keydown", onKeyDown)
  }, [isOpen])

  async function handleSignOut() {
    if (isSigningOut) {
      return
    }

    setIsSigningOut(true)

    try {
      await signOut()
      setIsOpen(false)
      router.replace("/")
      router.refresh()
    } finally {
      setIsSigningOut(false)
    }
  }

  return (
    <header
      className={cn(
        "sticky top-0 z-50 -mb-[76px] border-b transition-colors duration-300",
        isSolid
          ? "border-white/10 bg-ink shadow-[0_16px_40px_-24px_rgba(0,0,0,0.9)]"
          : "border-transparent bg-transparent"
      )}
    >
      <div className="mx-auto flex h-[76px] w-full max-w-[1240px] items-center justify-between gap-4 px-5 sm:px-8 lg:px-10">
        <Link
          href="/"
          aria-label="Turvo — home"
          onClick={() => setIsOpen(false)}
          className="group flex shrink-0 items-center gap-2.5 rounded-lg focus-visible:ring-2 focus-visible:ring-lime/70 focus-visible:ring-offset-4 focus-visible:ring-offset-ink focus-visible:outline-none"
        >
          <span className="grid size-9 place-items-center rounded-[11px] bg-lime text-ink shadow-[0_4px_16px_-4px_rgba(216,248,106,0.6)] transition-transform duration-300 group-hover:-rotate-6">
            <Goal aria-hidden="true" className="size-5" strokeWidth={2.2} />
          </span>
          <span className="flex flex-col leading-none">
            <span className="text-[1.02rem] font-extrabold tracking-[0.14em] text-cream">
              TURVO
            </span>
            <span className="mt-1 text-[0.55rem] font-semibold tracking-[0.26em] text-white/45">
              ARENA BOOKING
            </span>
          </span>
        </Link>

        <nav aria-label="Main" className="hidden lg:block">
          <ul className="flex items-center gap-0.5">
            {navLinks.map((link) => {
              const active = isActiveLink(link.href, pathname)

              return (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      navLinkStyles,
                      active ? "text-cream" : "text-white/65 hover:text-cream"
                    )}
                  >
                    {link.label}
                    <span
                      aria-hidden="true"
                      className={cn(
                        "absolute inset-x-4 -bottom-0.5 h-px origin-left bg-lime transition-transform duration-300",
                        active
                          ? "scale-x-100"
                          : "scale-x-0 group-hover:scale-x-100"
                      )}
                    />
                  </Link>
                </li>
              )
            })}
          </ul>
        </nav>

        <div className="hidden items-center gap-2 lg:flex">
          {isPending ? (
            <span
              aria-hidden="true"
              className="h-10 w-[132px] animate-pulse rounded-full bg-white/10"
            />
          ) : user ? (
            <DropdownMenu>
              <DropdownMenuTrigger className="group flex h-10 items-center gap-2 rounded-full border border-white/15 bg-white/5 py-1 pr-3 pl-1 text-cream transition-colors hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-lime/70 focus-visible:outline-none">
                <Avatar className="size-8 after:border-white/20">
                  {user.image ? (
                    <AvatarImage src={user.image} alt="" />
                  ) : null}
                  <AvatarFallback className="bg-lime text-[0.68rem] font-bold tracking-wide text-ink">
                    {initials}
                  </AvatarFallback>
                </Avatar>
                <span className="max-w-[112px] truncate text-[0.82rem] font-semibold">
                  {firstName}
                </span>
                <ChevronDown
                  aria-hidden="true"
                  className="size-3.5 text-white/45 transition-transform duration-200 data-[popup-open]:rotate-180"
                />
              </DropdownMenuTrigger>
              <DropdownMenuContent
                align="end"
                sideOffset={10}
                className="w-64 rounded-2xl border border-line bg-cream p-1.5 text-ink shadow-[0_24px_60px_-20px_rgba(10,26,18,0.5)]"
              >
                <div className="border-b border-line px-2.5 py-2.5">
                  <p className="truncate text-sm font-semibold">{displayName}</p>
                  <p className="mt-0.5 truncate text-xs text-fog">
                    {user.email}
                  </p>
                  <Badge
                    variant="outline"
                    className="mt-2 border-pitch/20 bg-pitch/5 text-[0.55rem] font-bold tracking-[0.14em] text-pitch uppercase"
                  >
                    {role}
                  </Badge>
                </div>
                <DropdownMenuItem
                  render={<Link href="/dashboard" />}
                  className="mt-1.5 rounded-xl px-3 py-2.5 text-sm font-medium text-ink/80"
                >
                  <LayoutDashboard aria-hidden="true" className="text-fog" />
                  Dashboard
                </DropdownMenuItem>
                <DropdownMenuItem
                  render={<Link href="/profile" />}
                  className="rounded-xl px-3 py-2.5 text-sm font-medium text-ink/80"
                >
                  <UserRound aria-hidden="true" className="text-fog" />
                  My profile
                </DropdownMenuItem>
                <DropdownMenuSeparator className="my-1" />
                <DropdownMenuItem
                  variant="destructive"
                  disabled={isSigningOut}
                  onClick={handleSignOut}
                  className="rounded-xl px-3 py-2.5 text-sm font-medium"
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
          ) : (
            <>
              <Button
                variant="ghost"
                render={<Link href="/login" />}
                nativeButton={false}
                className="h-9 rounded-full px-4 text-[0.82rem] font-medium text-white/70 hover:bg-white/5 hover:text-cream focus-visible:ring-2 focus-visible:ring-lime/70"
              >
                Log in
              </Button>
              <Button
                render={<Link href="/signup" />}
                nativeButton={false}
                className="group h-10 gap-2 rounded-full bg-lime pr-1.5 pl-5 text-[0.82rem] font-bold text-ink hover:bg-[#e4ff8c] focus-visible:ring-2 focus-visible:ring-cream focus-visible:ring-offset-2 focus-visible:ring-offset-ink"
              >
                Sign up
                <span className="grid size-7 place-items-center rounded-full bg-ink text-lime transition-transform duration-300 group-hover:rotate-45">
                  <ArrowUpRight aria-hidden="true" className="size-3.5" />
                </span>
              </Button>
            </>
          )}
        </div>

        <Button
          variant="outline"
          size="icon"
          onClick={() => setIsOpen((open) => !open)}
          aria-expanded={isOpen}
          aria-controls="mobile-navigation"
          aria-label={isOpen ? "Close navigation menu" : "Open navigation menu"}
          className="size-10 rounded-full border-white/15 bg-white/5 text-cream hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-lime/70 lg:hidden"
        >
          {isOpen ? (
            <X aria-hidden="true" className="size-5" />
          ) : (
            <Menu aria-hidden="true" className="size-5" />
          )}
        </Button>
      </div>

      {isOpen ? (
        <div
          id="mobile-navigation"
          className="animate-menu-in absolute inset-x-0 top-full border-t border-b border-white/10 bg-ink shadow-[0_30px_60px_-20px_rgba(0,0,0,0.85)] lg:hidden"
        >
          <nav
            aria-label="Mobile"
            className="mx-auto w-full max-w-[1240px] px-5 pt-3 pb-6 sm:px-8"
          >
            <ul className="space-y-1">
              {navLinks.map((link) => {
                const active = isActiveLink(link.href, pathname)

                return (
                  <li key={link.href}>
                    <Link
                      href={link.href}
                      onClick={() => setIsOpen(false)}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "flex items-center justify-between rounded-xl px-3 py-3 text-sm font-medium transition-colors",
                        active
                          ? "bg-white/5 text-cream"
                          : "text-white/70 hover:bg-white/5 hover:text-cream"
                      )}
                    >
                      <span className="flex items-center gap-2.5">
                        {active ? (
                          <span
                            aria-hidden="true"
                            className="size-1.5 rounded-full bg-lime"
                          />
                        ) : null}
                        {link.label}
                      </span>
                      <ChevronRight
                        aria-hidden="true"
                        className="size-4 text-white/30"
                      />
                    </Link>
                  </li>
                )
              })}
            </ul>

            {isPending ? (
              <div
                aria-hidden="true"
                className="mt-4 h-20 animate-pulse rounded-2xl border border-white/10 bg-white/5"
              />
            ) : user ? (
              <div className="mt-4 border-t border-white/10 pt-4">
                <div className="flex items-center gap-3 rounded-2xl bg-white/5 px-3 py-3">
                  <Avatar className="size-10 after:border-white/20">
                    {user.image ? (
                      <AvatarImage src={user.image} alt="" />
                    ) : null}
                    <AvatarFallback className="bg-lime text-[0.7rem] font-bold tracking-wide text-ink">
                      {initials}
                    </AvatarFallback>
                  </Avatar>
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-semibold text-cream">
                      {displayName}
                    </span>
                    <span className="mt-0.5 block truncate text-xs text-white/45">
                      {user.email}
                    </span>
                  </span>
                </div>

                <div className="mt-2 grid gap-2 sm:grid-cols-2">
                  <Button
                    render={<Link href="/dashboard" />}
                    nativeButton={false}
                    onClick={() => setIsOpen(false)}
                    className="h-11 gap-1.5 rounded-full bg-lime text-sm font-bold text-ink hover:bg-[#e4ff8c]"
                  >
                    <LayoutDashboard aria-hidden="true" className="size-4" />
                    Dashboard
                  </Button>
                  <Button
                    variant="outline"
                    render={<Link href="/profile" />}
                    nativeButton={false}
                    onClick={() => setIsOpen(false)}
                    className="h-11 gap-1.5 rounded-full border-white/20 bg-transparent text-sm font-semibold text-cream hover:bg-white/5"
                  >
                    <UserRound aria-hidden="true" className="size-4" />
                    My profile
                  </Button>
                </div>

                <Button
                  variant="ghost"
                  onClick={handleSignOut}
                  disabled={isSigningOut}
                  className="mt-2 h-11 w-full gap-1.5 rounded-full text-sm font-semibold text-white/70 hover:bg-white/5 hover:text-cream"
                >
                  {isSigningOut ? (
                    <Loader2 aria-hidden="true" className="size-4 animate-spin" />
                  ) : (
                    <LogOut aria-hidden="true" className="size-4" />
                  )}
                  {isSigningOut ? "Logging out…" : "Log out"}
                </Button>
              </div>
            ) : (
              <div className="mt-4 grid gap-2 border-t border-white/10 pt-4 sm:grid-cols-2">
                <Button
                  variant="outline"
                  render={<Link href="/login" />}
                  nativeButton={false}
                  onClick={() => setIsOpen(false)}
                  className="h-11 rounded-full border-white/20 bg-transparent text-sm font-semibold text-cream hover:bg-white/5"
                >
                  Log in
                </Button>
                <Button
                  render={<Link href="/signup" />}
                  nativeButton={false}
                  onClick={() => setIsOpen(false)}
                  className="h-11 gap-1.5 rounded-full bg-lime text-sm font-bold text-ink hover:bg-[#e4ff8c]"
                >
                  Sign up free
                  <ArrowUpRight aria-hidden="true" className="size-4" />
                </Button>
              </div>
            )}
          </nav>
        </div>
      ) : null}
    </header>
  )
}
