import { defineConfig } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  // `prisma generate` needs no database, so a missing DATABASE_URL must not stop the build.
  datasource: { url: process.env.DATABASE_URL ?? "" },
});
