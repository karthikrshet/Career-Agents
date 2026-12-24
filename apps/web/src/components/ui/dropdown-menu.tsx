"use client";

import type { ComponentProps } from "react";
import * as Primitive from "@radix-ui/react-dropdown-menu";
import { cn } from "@/lib/utils";

export const DropdownMenu = Primitive.Root;
export const DropdownMenuTrigger = Primitive.Trigger;

export const DropdownMenuContent = ({ className, sideOffset = 4, ...props }: ComponentProps<typeof Primitive.Content>) => (
  <Primitive.Portal>
    <Primitive.Content sideOffset={sideOffset} className={cn("z-50 min-w-40 rounded-lg border bg-popover p-1 text-popover-foreground shadow-md", className)} {...props} />
  </Primitive.Portal>
);

export const DropdownMenuItem = ({ className, ...props }: ComponentProps<typeof Primitive.Item>) => <Primitive.Item className={cn("flex min-h-9 cursor-pointer select-none items-center gap-2 rounded-md px-2 text-sm outline-none focus:bg-accent focus:text-accent-foreground data-[disabled]:pointer-events-none data-[disabled]:opacity-50", className)} {...props} />;
