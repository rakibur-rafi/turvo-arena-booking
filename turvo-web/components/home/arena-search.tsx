import { CalendarDays, MapPin, Search, Trophy } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { cn } from "@/lib/utils"

const locations = [
  { value: "dhaka", label: "Dhaka" },
  { value: "chattogram", label: "Chattogram" },
  { value: "sylhet", label: "Sylhet" },
  { value: "khulna", label: "Khulna" },
]

const sports = [
  { value: "football", label: "Football" },
  { value: "futsal", label: "Futsal" },
  { value: "cricket", label: "Cricket" },
  { value: "badminton", label: "Badminton" },
  { value: "tennis", label: "Tennis" },
  { value: "basketball", label: "Basketball" },
]

const fieldStyles =
  "group flex min-w-0 items-center gap-3 rounded-2xl bg-white px-3.5 py-3 ring-1 ring-ink/[0.06] transition-all duration-200 focus-within:ring-2 focus-within:ring-pitch/30 sm:px-4"

const labelStyles =
  "block text-[0.64rem] font-bold tracking-[0.16em] text-fog uppercase"

const controlStyles =
  "h-auto w-full rounded-none border-0 bg-transparent px-0 py-0 text-[0.95rem] font-semibold text-ink shadow-none outline-none focus-visible:border-transparent focus-visible:ring-0 md:text-[0.82rem]"

const iconStyles =
  "grid size-9 shrink-0 place-items-center rounded-xl bg-pitch/[0.07] text-pitch transition-colors duration-200 group-focus-within:bg-pitch group-focus-within:text-cream"

export function ArenaSearch() {
  return (
    <form
      role="search"
      aria-label="Find an arena"
      action="/arenas"
      method="get"
      className="rounded-[26px] bg-cream p-2 shadow-[0_30px_80px_-24px_rgba(0,0,0,0.65)] ring-1 ring-white/40"
    >
      <div className="grid gap-1.5 sm:grid-cols-3 lg:grid-cols-[1.15fr_1fr_1fr_auto]">
        <div className={fieldStyles}>
          <span aria-hidden="true" className={iconStyles}>
            <MapPin className="size-4" />
          </span>
          <span className="min-w-0 flex-1">
            <Label htmlFor="hero-location" className={labelStyles}>
              Location
            </Label>
            <Select
              name="location"
              defaultValue="dhaka"
              items={locations}
            >
              <SelectTrigger
                id="hero-location"
                className={cn(controlStyles, "mt-0.5 gap-2 pr-5")}
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent alignItemWithTrigger={false}>
                {locations.map((location) => (
                  <SelectItem
                    key={location.value}
                    value={location.value}
                    className="py-2 text-sm"
                  >
                    {location.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </span>
        </div>

        <div className={fieldStyles}>
          <span aria-hidden="true" className={iconStyles}>
            <Trophy className="size-4" />
          </span>
          <span className="min-w-0 flex-1">
            <Label htmlFor="hero-sport" className={labelStyles}>
              Sport
            </Label>
            <Select name="sport" defaultValue="football" items={sports}>
              <SelectTrigger
                id="hero-sport"
                className={cn(controlStyles, "mt-0.5 gap-2 pr-5")}
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent alignItemWithTrigger={false}>
                {sports.map((sport) => (
                  <SelectItem
                    key={sport.value}
                    value={sport.value}
                    className="py-2 text-sm"
                  >
                    {sport.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </span>
        </div>

        <div className={fieldStyles}>
          <span aria-hidden="true" className={iconStyles}>
            <CalendarDays className="size-4" />
          </span>
          <span className="min-w-0 flex-1">
            <Label htmlFor="hero-date" className={labelStyles}>
              Date
            </Label>
            <Input
              id="hero-date"
              name="date"
              type="date"
              className={cn(controlStyles, "mt-0.5 cursor-text [color-scheme:light]")}
            />
          </span>
        </div>

        <Button
          type="submit"
          className="group h-[60px] gap-2 rounded-2xl bg-ink px-6 text-sm font-semibold text-cream hover:bg-pitch focus-visible:ring-2 focus-visible:ring-pitch focus-visible:ring-offset-2 focus-visible:ring-offset-cream sm:col-span-3 lg:col-span-1 lg:h-auto"
        >
          <Search
            aria-hidden="true"
            className="size-4 text-lime transition-transform duration-200 group-hover:-rotate-6"
          />
          Search arenas
        </Button>
      </div>
    </form>
  )
}
