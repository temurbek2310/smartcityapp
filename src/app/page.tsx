import { redirect } from "next/navigation";

// The map is the front door. A signed-out visitor is bounced from there to
// /welcome by AuthGate, with ?next= so they come straight back.
export default function IndexPage() {
  redirect("/map");
}
