"use client"

import { useState, type FormEvent } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import {
  AlertCircle,
  ArrowRight,
  Eye,
  EyeOff,
  Loader2,
  LockKeyhole,
  Mail,
} from "lucide-react"

import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { authClient } from "@/lib/auth-client"
import { safeRedirectPath } from "@/lib/safe-redirect"

const inputStyles =
  "h-12 rounded-xl border-line bg-white pl-11 pr-4 text-sm font-medium text-ink shadow-[0_1px_2px_rgba(10,26,18,0.04)] transition-colors placeholder:text-fog/60 focus-visible:border-pitch focus-visible:ring-4 focus-visible:ring-pitch/10 md:text-sm"

const iconStyles =
  "pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-fog transition-colors group-focus-within:text-pitch"

const toggleStyles =
  "absolute top-1/2 right-2 size-8 -translate-y-1/2 rounded-lg text-fog hover:bg-ink/5 hover:text-ink"

export function LoginForm({ next }: { next?: string }) {
  const router = useRouter()
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const redirectTo = safeRedirectPath(next)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (isSubmitting) {
      return
    }

    setError(null)

    const formData = new FormData(event.currentTarget)
    const email = String(formData.get("email") ?? "").trim()
    const password = String(formData.get("password") ?? "")

    if (!email || !password) {
      setError("Enter your email and password to continue.")
      return
    }

    setIsSubmitting(true)

    try {
      const { error: signInError } = await authClient.signIn.email({
        email,
        password,
      })

      if (signInError) {
        setError(
          signInError.message ??
            "We couldn't sign you in. Check your details and try again."
        )
        return
      }

      router.replace(redirectTo)
      router.refresh()
    } catch {
      setError("Something went wrong. Please try again.")
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div>
      <header>
        <p className="inline-flex items-center gap-2 text-[0.62rem] font-bold tracking-[0.18em] text-pitch uppercase">
          <span aria-hidden="true" className="size-1.5 rounded-full bg-pitch" />
          Member access
        </p>
        <h1 className="mt-4 text-[2.15rem] leading-[1.05] font-extrabold tracking-[-0.04em] text-ink">
          Welcome{" "}
          <span className="font-display text-[1.12em] font-normal italic text-pitch">
            back.
          </span>
        </h1>
        <p className="mt-3 text-sm leading-6 text-fog">
          Log in to see your bookings, saved arenas, and tonight&apos;s open
          slots.
        </p>
      </header>

      <form onSubmit={handleSubmit} className="mt-8 space-y-5">
        {error ? (
          <Alert
            variant="destructive"
            className="rounded-xl border-destructive/20 bg-destructive/5 px-3.5 py-3 text-sm leading-5"
          >
            <AlertCircle aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
            <AlertDescription className="text-destructive">
              {error}
            </AlertDescription>
          </Alert>
        ) : null}

        <div>
          <Label
            htmlFor="login-email"
            className="mb-1.5 text-[0.8rem] font-semibold text-ink"
          >
            Email
          </Label>
          <div className="group relative">
            <Mail aria-hidden="true" className={iconStyles} />
            <Input
              id="login-email"
              name="email"
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              required
              className={inputStyles}
            />
          </div>
        </div>

        <div>
          <Label
            htmlFor="login-password"
            className="mb-1.5 text-[0.8rem] font-semibold text-ink"
          >
            Password
          </Label>
          <div className="group relative">
            <LockKeyhole aria-hidden="true" className={iconStyles} />
            <Input
              id="login-password"
              name="password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              placeholder="Enter your password"
              required
              className={`${inputStyles} pr-12`}
            />
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              onClick={() => setShowPassword((visible) => !visible)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              aria-pressed={showPassword}
              aria-controls="login-password"
              className={toggleStyles}
            >
              {showPassword ? (
                <EyeOff aria-hidden="true" className="size-4" />
              ) : (
                <Eye aria-hidden="true" className="size-4" />
              )}
            </Button>
          </div>
        </div>

        <Button
          type="submit"
          disabled={isSubmitting}
          className="group h-12 w-full gap-2 rounded-full bg-ink px-6 text-sm font-semibold text-cream hover:bg-pitch focus-visible:ring-2 focus-visible:ring-pitch focus-visible:ring-offset-2 focus-visible:ring-offset-cream disabled:opacity-70"
        >
          {isSubmitting ? (
            <>
              <Loader2 aria-hidden="true" className="size-4 animate-spin" />
              Logging in…
            </>
          ) : (
            <>
              Log in
              <ArrowRight
                aria-hidden="true"
                className="size-4 text-lime transition-transform duration-200 group-hover:translate-x-0.5"
              />
            </>
          )}
        </Button>
      </form>

      <p className="mt-6 text-center text-sm text-fog">
        New to Turvo?{" "}
        <Link
          href="/signup"
          className="font-semibold text-pitch underline-offset-4 hover:underline"
        >
          Create an account
        </Link>
      </p>
    </div>
  )
}
