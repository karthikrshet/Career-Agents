import type { Metadata } from "next";
import { companyGuides } from "@/server/companies";
import { Guides } from "./guides";

export const metadata: Metadata = { title: "Company guides", description: "Interview stages, skills and preparation steps for well-known companies." };
export const dynamic = "force-static";

export default async function PrepHubPage() {
  return <Guides companies={await companyGuides()} />;
}
