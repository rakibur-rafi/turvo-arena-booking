import { Check, Goal, Star } from "lucide-react"
import Image from "next/image"

const benefits = [
  "Real-time availability at 120+ verified venues",
  "Transparent pricing with instant confirmation",
  "Trusted by 2,400+ players every month",
]

export function AuthShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-svh bg-cream pt-[76px]">
      <div className="grid min-h-[calc(100svh-76px)] lg:grid-cols-[1.06fr_0.94fr]">
        <aside className="relative hidden overflow-hidden bg-ink lg:block">
          <Image
            src="/images/hero-banner.jfif"
            alt=""
            fill
            sizes="(min-width: 1024px) 55vw, 0px"
            className="object-cover object-center"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-r from-ink via-ink/75 to-ink/35"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-t from-ink via-ink/10 to-ink/60"
          />

          <div className="relative flex h-full flex-col justify-between gap-12 p-12 xl:p-16">
            <div className="inline-flex w-fit items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3.5 py-1.5 backdrop-blur-sm">
              <Goal
                aria-hidden="true"
                className="size-3.5 text-lime"
                strokeWidth={2.2}
              />
              <span className="text-[0.6rem] font-bold tracking-[0.2em] text-white/70 uppercase">
                Turvo players
              </span>
            </div>

            <div>
              <h2 className="max-w-[15ch] text-[clamp(2.6rem,3.8vw,3.9rem)] leading-[0.98] font-extrabold tracking-[-0.045em] text-cream">
                The pitch is ready.
                <span className="mt-1 block font-display text-[1.1em] leading-[0.95] font-normal tracking-[-0.01em] italic text-lime">
                  Are you?
                </span>
              </h2>
              <p className="mt-5 max-w-[42ch] text-sm leading-7 text-white/65">
                Join the players who book verified football turfs, cricket nets,
                and indoor courts across Bangladesh — without a single phone
                call.
              </p>

              <ul className="mt-8 space-y-3">
                {benefits.map((benefit) => (
                  <li
                    key={benefit}
                    className="flex items-center gap-3 text-[0.82rem] text-white/70"
                  >
                    <span className="grid size-5 shrink-0 place-items-center rounded-full bg-lime/15 text-lime">
                      <Check
                        aria-hidden="true"
                        className="size-3"
                        strokeWidth={3}
                      />
                    </span>
                    {benefit}
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-4 backdrop-blur-sm">
              <div className="flex items-center gap-1 text-lime">
                {Array.from({ length: 5 }).map((_, index) => (
                  <Star
                    key={index}
                    aria-hidden="true"
                    className="size-3.5 fill-current"
                  />
                ))}
              </div>
              <p className="mt-2 text-xs text-white/55">
                <span className="font-semibold text-cream">4.9/5</span> from
                players who booked this month
              </p>
            </div>
          </div>
        </aside>

        <section className="relative flex items-center justify-center overflow-hidden px-5 py-10 sm:px-8 lg:px-12 lg:py-14">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-24 -right-24 size-72 rounded-full bg-leaf/10 blur-3xl"
          />
          <div className="relative w-full max-w-[420px]">{children}</div>
        </section>
      </div>
    </div>
  )
}
