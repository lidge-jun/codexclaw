if (process.env.NODE_ENV !== 'test') {
  try { close(); } catch (error) {}
}
