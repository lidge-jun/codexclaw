function computeHash(input: string): string {
  return input.trim().toLowerCase();
}

export function run(input: string): string {
  return computeHash(input);
}
