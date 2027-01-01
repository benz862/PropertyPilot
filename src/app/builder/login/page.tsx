import { redirect } from "next/navigation";

/**
 * One sign-in only: the Tour Builder login lives at the website's
 * /login. This path remains as a redirect so older links, bookmarks
 * and emails keep working.
 */
export default function BuilderLoginRedirect() {
  redirect("/login");
}
