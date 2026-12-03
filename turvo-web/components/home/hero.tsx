import Image from "next/image"
import Link from "next/link"
import {
  ArrowUpRight,
  Clock3,
  Play,
  ShieldCheck,
  Star,
  Zap,
} from "lucide-react"

import { Button } from "@/components/ui/button"
import { ArenaSearch } from "@/components/home/arena-search"

export function Hero() {
  return (
    <section
      aria-labelledby="hero-heading"
      className="relative isolate overflow-hidden bg-ink text-cream"
    >
      <Image
        src="/images/hero-banner.jfif"
        alt="Aerial view of a freshly marked five-a-side football pitch with a goal"
        fill
        priority
        sizes="100vw"
        quality={85}
        className="animate-fade-in object-cover object-center"
      />

      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-r from-ink via-ink/75 to-ink/10"
      />
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-t from-ink via-transparent to-ink/55"
      />
      <div
        aria-hidden="true"
        className="absolute -top-24 right-0 size-[540px] rounded-full bg-leaf/20 blur-[140px]"
      />

      <div className="relative mx-auto w-full max-w-[1240px] px-5 pt-32 pb-10 sm:px-8 sm:pt-36 lg:px-10 lg:pt-40 lg:pb-14">
        <div className="flex flex-col  text-center items-center gap-10 ">
          <div>
            <h1
              id="hero-heading"
              className="animate-fade-up mt-6 text-[clamp(2.55rem,5.6vw,4.65rem)] leading-[0.96] font-extrabold tracking-[-0.045em] text-balance text-cream [animation-delay:80ms]"
            >
              The Perfect Ground for 
              <span className="mt-1 block font-display text-[1.08em] leading-[0.92] font-normal tracking-[-0.01em] italic text-lime">
                Every Game.
              </span>
            </h1>

            <p className="animate-fade-up mx-auto mt-6 text-center  leading-7 text-white/70 [animation-delay:160ms] sm:text-base">
             Discover five-a-side football, cricket nets, and indoor courts all in one place.
            </p>

            <div className="animate-fade-up mt-8 flex flex-col items-center gap-3 [animation-delay:240ms] sm:flex-row sm:justify-center">
              <Button
                render={<Link href="/arenas" />}
                nativeButton={false}
                className="group h-12 gap-2 rounded-full bg-lime px-6 text-sm font-bold text-ink hover:bg-[#e4ff8c] focus-visible:ring-2 focus-visible:ring-cream focus-visible:ring-offset-2 focus-visible:ring-offset-ink"
              >
                Explore arenas
                <ArrowUpRight
                  aria-hidden="true"
                  className="size-4 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                />
              </Button>
              <Button
                variant="outline"
                render={<Link href="/#how-it-works" />}
                nativeButton={false}
                className="group h-12 gap-2.5 rounded-full border-white/20 bg-transparent px-5 text-sm font-semibold text-cream hover:border-white/35 hover:bg-white/[0.06] focus-visible:ring-2 focus-visible:ring-lime/70"
              >
                <span className="grid size-6 place-items-center rounded-full bg-white/10 transition-colors group-hover:bg-lime group-hover:text-ink">
                  <Play aria-hidden="true" className="size-2.5 fill-current" />
                </span>
                How it works
              </Button>
            </div>

            <div className="animate-fade-up mt-8 flex flex-wrap items-center justify-center gap-x-5 gap-y-3 [animation-delay:320ms]">
              <div className="flex items-center gap-1.5 text-xs text-white/60">
                <Star aria-hidden="true" className="size-3.5 fill-lime text-lime" />
                <span>
                  <span className="font-semibold text-cream">4.9</span> from
                  2,400+ players
                </span>
              </div>
              <div aria-hidden="true" className="hidden h-4 w-px bg-white/15 sm:block" />
              <div className="flex items-center gap-1.5 text-xs text-white/60">
                <ShieldCheck aria-hidden="true" className="size-3.5 text-lime" />
                <span>
                  <span className="font-semibold text-cream">120+</span> verified
                  arenas
                </span>
              </div>
            </div>
          </div>

        </div>

        <div className="animate-fade-up mt-10 [animation-delay:300ms] lg:mt-12">
          <ArenaSearch />

          <div className="mt-4 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-[0.66rem] font-semibold tracking-[0.14em] text-white/50 uppercase">
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck aria-hidden="true" className="size-3.5 text-lime/80" />
              Verified arenas
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Clock3 aria-hidden="true" className="size-3.5 text-lime/80" />
              Real-time slots
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Zap aria-hidden="true" className="size-3.5 text-lime/80" />
              Instant confirmation
            </span>
          </div>
        </div>
      </div>
    </section>
  )
}
