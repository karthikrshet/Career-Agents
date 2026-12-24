import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="mx-auto flex max-w-md flex-col items-start gap-4 px-4 py-20">
      <h1 className="text-2xl font-bold">There is no page here</h1>
      <p className="text-muted-foreground">The link may be old, or the address has a typo.</p>
      <div className="flex gap-2"><Button asChild><Link href="/dashboard">Dashboard</Link></Button><Button asChild variant="outline"><Link href="/">Home</Link></Button></div>
    </div>
  );
}
