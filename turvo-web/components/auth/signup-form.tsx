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
  UserRound,
} from "lucide-react"

import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { authClient } from "@/lib/auth-client"

const inputStyles =
  "h-12 rounded-xl border-line bg-white pl-11 pr-4 text-sm font-medium text-ink shadow-[0_1px_2px_rgba(10,26,18,0.04)] transition-colors placeholder:text-fog/60 focus-visible:border-pitch focus-visible:ring-4 focus-visible:ring-pitch/10 md:text-sm"

const iconStyles =
  "pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-fog transition-colors group-focus-within:text-pitch"

const toggleStyles =
  "absolute top-1/2 right-2 size-8 -translate-y-1/2 rounded-lg text-fog hover:bg-ink/5 hover:text-ink"

export function SignupForm() {
  const router = useRouter()
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (isSubmitting) {
      return
    }

    setError(null)

    const formData = new FormData(event.currentTarget)
    const name = String(formData.get("name") ?? "").trim()
    const email = String(formData.get("email") ?? "").trim()
    const password = String(formData.get("password") ?? "")
    const confirmPassword = String(formData.get("confirmPassword") ?? "")

    if (!name || !email || !password || !confirmPassword) {
      setError("Fill in every field to create your account.")
      return
    }

    if (name.length < 2) {
      setError("Enter your full name.")
      return
    }

    if (password.length < 8) {
      setError("Use a password with at least 8 characters.")
      return
    }

    if (password !== confirmPassword) {
      setError("Those passwords don't match.")
      return
    }

    setIsSubmitting(true)

    try {
      const { error: signUpError } = await authClient.signUp.email({
        name,
        email,
        password,
      })

      if (signUpError) {
        setError(
          signUpError.message ??
            "We couldn't create your account. Please try again."
        )
        return
      }

      router.replace("/dashboard")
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
          Join the club
        </p>
        <h1 className="mt-4 text-[2.15rem] leading-[1.05] font-extrabold tracking-[-0.04em] text-ink">
          Create your{" "}
          <span className="font-display text-[1.12em] font-normal italic text-pitch">
            account.
          </span>
        </h1>
        <p className="mt-3 text-sm leading-6 text-fog">
          Set up your player profile and book your first arena in minutes.
        </p>
      </header>

      <form onSubmit={handleSubmit} className="mt-8 space-y-4">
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
            htmlFor="signup-name"
            className="mb-1.5 text-[0.8rem] font-semibold text-ink"
          >
            Full name
          </Label>
          <div className="group relative">
            <UserRound aria-hidden="true" className={iconStyles} />
            <Input
              id="signup-name"
              name="name"
              type="text"
              autoComplete="name"
              placeholder="Araf Rahman"
              required
              minLength={2}
              maxLength={80}
              className={inputStyles}
            />
          </div>
        </div>

        <div>
          <Label
            htmlFor="signup-email"
            className="mb-1.5 text-[0.8rem] font-semibold text-ink"
          >
            Email
          </Label>
          <div className="group relative">
            <Mail aria-hidden="true" className={iconStyles} />
            <Input
              id="signup-email"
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
            htmlFor="signup-password"
            className="mb-1.5 text-[0.8rem] font-semibold text-ink"
          >
            Password
          </Label>
          <div className="group relative">
            <LockKeyhole aria-hidden="true" className={iconStyles} />
            <Input
              id="signup-password"
              name="password"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              placeholder="Create a password"
              required
              minLength={8}
              className={`${inputStyles} pr-12`}
            />
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              onClick={() => setShowPassword((visible) => !visible)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              aria-pressed={showPassword}
              aria-controls="signup-password"
              className={toggleStyles}
            >
              {showPassword ? (
                <EyeOff aria-hidden="true" className="size-4" />
              ) : (
                <Eye aria-hidden="true" className="size-4" />
              )}
            </Button>
          </div>
          <p className="mt-1.5 text-[0.7rem] text-fog">
            Use at least 8 characters.
          </p>
        </div>

        <div>
          <Label
            htmlFor="signup-confirm-password"
            className="mb-1.5 text-[0.8rem] font-semibold text-ink"
          >
            Confirm password
          </Label>
          <div className="group relative">
            <LockKeyhole aria-hidden="true" className={iconStyles} />
            <Input
              id="signup-confirm-password"
              name="confirmPassword"
              type={showConfirmPassword ? "text" : "password"}
              autoComplete="new-password"
              placeholder="Repeat your password"
              required
              minLength={8}
              className={`${inputStyles} pr-12`}
            />
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              onClick={() => setShowConfirmPassword((visible) => !visible)}
              aria-label={
                showConfirmPassword
                  ? "Hide confirm password"
                  : "Show confirm password"
              }
              aria-pressed={showConfirmPassword}
              aria-controls="signup-confirm-password"
              className={toggleStyles}
            >
              {showConfirmPassword ? (
                <EyeOff aria-hidden="true" className="size-4" />
              ) : (
                <Eye aria-hidden="true" className="size-4" />
              )}
            </Button>
          </div>
        </div>

        <div className="pt-2">
          <Button
            type="submit"
            disabled={isSubmitting}
            className="group h-12 w-full gap-2 rounded-full bg-ink px-6 text-sm font-semibold text-cream hover:bg-pitch focus-visible:ring-2 focus-visible:ring-pitch focus-visible:ring-offset-2 focus-visible:ring-offset-cream disabled:opacity-70"
          >
            {isSubmitting ? (
              <>
                <Loader2 aria-hidden="true" className="size-4 animate-spin" />
                Creating account…
              </>
            ) : (
              <>
                Create account
                <ArrowRight
                  aria-hidden="true"
                  className="size-4 text-lime transition-transform duration-200 group-hover:translate-x-0.5"
                />
              </>
            )}
          </Button>
        </div>
      </form>

      <p className="mt-6 text-center text-sm text-fog">
        Already have an account?{" "}
        <Link
          href="/login"
          className="font-semibold text-pitch underline-offset-4 hover:underline"
        >
          Log in
        </Link>
      </p>
    </div>
  )
}
