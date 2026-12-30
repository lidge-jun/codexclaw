class Handler {
  run(n: number) {
    if (Number.isInteger(n) && n >= 0 && n <= 40) return n;
  }
}
