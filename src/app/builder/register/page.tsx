import Link from "next/link";

import { BuilderRegisterForm } from "@/components/builder/auth-forms";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export default function BuilderRegisterPage() {
  return (
    <div className="flex justify-center py-8">
      <Card className="w-full max-w-md shadow-lg">
        <CardHeader className="text-center">
          <CardTitle className="text-2xl">Create your Tour Builder account</CardTitle>
          <CardDescription>Pick your tour address, then choose a pack</CardDescription>
        </CardHeader>
        <CardContent>
          <BuilderRegisterForm />
          <p className="mt-6 text-center text-sm text-muted-foreground">
            Already have an account?{" "}
            <Link href="/builder/login" className="font-medium text-foreground underline">
              Sign in
            </Link>
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
