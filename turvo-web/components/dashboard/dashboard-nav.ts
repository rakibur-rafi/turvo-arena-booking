import type { LucideIcon } from "lucide-react"
import {
  Building2,
  CalendarCheck2,
  Clock3,
  CreditCard,
  LayoutDashboard,
  Users,
  Wallet,
} from "lucide-react"

import type { Role } from "@/lib/auth-roles"

export type DashboardNavItem = {
  label: string
  href: string
  icon: LucideIcon
  /** Sections that are not built yet are shown as disabled instead of dead links. */
  available?: boolean
}

export type DashboardWorkspace = {
  label: string
  summary: string
  navLabel: string
  items: DashboardNavItem[]
}

export const dashboardWorkspaces: Record<Role, DashboardWorkspace> = {
  customer: {
    label: "Customer",
    summary:
      "Book verified arenas, keep track of your sessions, and review your payment history.",
    navLabel: "Your account",
    items: [
      {
        label: "Overview",
        href: "/dashboard",
        icon: LayoutDashboard,
        available: true,
      },
      {
        label: "My bookings",
        href: "/dashboard/bookings",
        icon: CalendarCheck2,
      },
      {
        label: "Payment history",
        href: "/dashboard/payments",
        icon: Wallet,
      },
    ],
  },
  owner: {
    label: "Owner",
    summary:
      "Publish arenas, keep weekly hours current, and manage availability for the courts you run.",
    navLabel: "Arena operations",
    items: [
      {
        label: "Overview",
        href: "/dashboard",
        icon: LayoutDashboard,
        available: true,
      },
      {
        label: "My arenas",
        href: "/dashboard/arenas",
        icon: Building2,
      },
      {
        label: "Availability",
        href: "/dashboard/availability",
        icon: Clock3,
      },
      {
        label: "Bookings",
        href: "/dashboard/bookings",
        icon: CalendarCheck2,
      },
    ],
  },
  admin: {
    label: "Admin",
    summary:
      "Oversee arenas, bookings, and payment exceptions across the platform.",
    navLabel: "Platform administration",
    items: [
      {
        label: "Overview",
        href: "/dashboard",
        icon: LayoutDashboard,
        available: true,
      },
      {
        label: "Arenas",
        href: "/dashboard/arenas",
        icon: Building2,
      },
      {
        label: "Bookings",
        href: "/dashboard/bookings",
        icon: CalendarCheck2,
      },
      {
        label: "Payment exceptions",
        href: "/dashboard/payments",
        icon: CreditCard,
      },
      {
        label: "Users",
        href: "/dashboard/users",
        icon: Users,
      },
    ],
  },
}
