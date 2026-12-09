// =====================================================================
// ETORF — Utilitaire de composition de classes CSS
//
// Fusionne des classes conditionnelles en gérant les conflits Tailwind.
// Exemple :
//   cn('px-2 py-1', isActive && 'bg-etorf-primary', 'text-white')
// =====================================================================

type ClassValue =
  | string
  | number
  | null
  | undefined
  | false
  | ClassValue[]
  | { [key: string]: boolean | undefined | null };

export function cn(...inputs: ClassValue[]): string {
  const classes: string[] = [];

  const process = (input: ClassValue) => {
    if (!input) return;

    if (typeof input === 'string' || typeof input === 'number') {
      classes.push(String(input));
      return;
    }

    if (Array.isArray(input)) {
      input.forEach(process);
      return;
    }

    if (typeof input === 'object') {
      for (const [key, value] of Object.entries(input)) {
        if (value) classes.push(key);
      }
    }
  };

  inputs.forEach(process);

  return classes.join(' ');
}
