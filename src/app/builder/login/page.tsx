import Link from "next/link";

import { BuilderLoginForm } from "@/components/builder/auth-forms";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export default function BuilderLoginPage() {
  return (
    <div className="flex justify-center py-8">
      <Card className="w-full max-w-md shadow-lg">
        <CardHeader className="text-center">
          <CardTitle className="text-2xl">Tour Builder sign in</CardTitle>
          <CardDescription>Sign in to build tours and see your leads</CardDescription>
        </CardHeader>
        <CardContent>
          <BuilderLoginForm />
          <p className="mt-6 text-center text-sm text-muted-foreground">
            No account?{" "}
            <Link href="/builder/register" className="font-medium text-foreground underline">
              Create one
            </Link>
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
