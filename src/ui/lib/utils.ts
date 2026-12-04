import { type ClassValue, clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

/** Łączy klasy Tailwind, rozwiązując konflikty (konwencja shadcn/ui). */
export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}
