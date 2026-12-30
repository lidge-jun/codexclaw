function computeHash(input: string): string {
  return input.trim().toLowerCase();
}

const wrapHash = (input: string) => computeHash(input);

export function run(input: string): string {
  return wrapHash(input);
}
