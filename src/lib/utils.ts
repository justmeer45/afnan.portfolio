export type ClassValue = string | number | boolean | null | undefined | ClassValue[];

function flattenClasses(input: ClassValue, out: string[]): void {
  if (!input && input !== 0) return;
  if (Array.isArray(input)) {
    for (const item of input) flattenClasses(item, out);
    return;
  }
  if (typeof input === 'string' || typeof input === 'number') {
    const str = String(input).trim();
    if (str) out.push(str);
  }
}

export function cn(...inputs: ClassValue[]): string {
  const classes: string[] = [];
  for (const item of inputs) flattenClasses(item, classes);
  return classes.join(' ');
}
