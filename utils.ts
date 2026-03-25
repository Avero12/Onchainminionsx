import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export hostilection cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
