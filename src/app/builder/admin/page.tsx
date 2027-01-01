import { redirect } from "next/navigation";

import { AdminClient } from "@/components/builder/admin-client";
import { getCurrentAccount, isAdmin } from "@/lib/builder/auth";

export const dynamic = "force-dynamic";

export default async function BuilderAdminPage() {
  const account = await getCurrentAccount();
  if (!account) redirect("/builder/login");
  if (!isAdmin(account)) redirect("/builder/dashboard");
  return (
    <div>
      <h1 className="mb-4 text-2xl font-bold">PropertyPilot back office</h1>
      <AdminClient />
    </div>
  );
}
