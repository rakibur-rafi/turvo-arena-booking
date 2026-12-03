import type { Metadata } from "next"

import { AuthShell } from "@/components/auth/auth-shell"
import { SignupForm } from "@/components/auth/signup-form"

export const metadata: Metadata = {
  title: "Create an account — Turvo",
  description:
    "Create your Turvo account to book verified football turfs, cricket nets, and indoor courts.",
}

export default function SignupPage() {
  return (
    <AuthShell>
      <SignupForm />
    </AuthShell>
  )
}
