import { redirect } from "next/navigation";

/**
 * One sign-up only: Tour Builder registration lives at the website's
 * /signup. This path remains as a redirect so older links, bookmarks
 * and emails keep working.
 */
export default function BuilderRegisterRedirect() {
  redirect("/signup");
}
