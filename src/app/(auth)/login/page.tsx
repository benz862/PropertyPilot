import Link from "next/link";
import { redirect } from "next/navigation";

import { BuilderLoginForm } from "@/components/builder/auth-forms";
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
 * THE sign-in door (Glenn, Jan 1, 2027): the website's /login IS the
 * Tour Builder login — same accounts, same session, same form the
 * builder has always used. There is no second sign-in. A member who
 * is already signed in lands where their role belongs instead of
 * seeing the form again.
 */
export default async function LoginPage() {
  const account = await getCurrentAccount();
  if (account) {
    redirect(isAdmin(account) ? "/builder/admin" : "/builder/dashboard");
  }
  return (
    <div className="flex min-h-screen items-center justify-center px-4 py-12">
      <Card className="w-full max-w-md shadow-lg">
        <CardHeader className="text-center">
          <CardTitle className="text-2xl">Welcome back</CardTitle>
          <CardDescription>
            Sign in to your Tour Builder — your tours, leads and showings
          </CardDescription>
        </CardHeader>
        <CardContent>
          <BuilderLoginForm />
          <p className="mt-6 text-center text-sm text-muted-foreground">
            No account?{" "}
            <Link href="/signup" className="font-medium text-primary hover:underline">
              Get started
            </Link>
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
