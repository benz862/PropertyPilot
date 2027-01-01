import Link from "next/link";
import { redirect } from "next/navigation";

import { BuilderRegisterForm } from "@/components/builder/auth-forms";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { getCurrentAccount, isAdmin } from "@/lib/builder/auth";

export const dynamic = "force-dynamic";

/**
 * THE sign-up door, matching /login: the website's /signup IS the
 * Tour Builder registration — the old scaffold form that went nowhere
 * is gone. Signed-in members land on their dashboard instead.
 */
export default async function SignupPage() {
  const account = await getCurrentAccount();
  if (account) {
    redirect(isAdmin(account) ? "/builder/admin" : "/builder/dashboard");
  }
  return (
    <div className="flex min-h-screen items-center justify-center px-4 py-12">
      <Card className="w-full max-w-md shadow-lg">
        <CardHeader className="text-center">
          <CardTitle className="text-2xl">Create your account</CardTitle>
          <CardDescription>
            Start building AI property tours in minutes
          </CardDescription>
        </CardHeader>
        <CardContent>
          <BuilderRegisterForm />
          <p className="mt-6 text-center text-sm text-muted-foreground">
            Already have an account?{" "}
            <Link href="/login" className="font-medium text-primary hover:underline">
              Sign in
            </Link>
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
