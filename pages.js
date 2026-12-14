// Distribute the remainder across pages so the last leaf never has a lone frame.
export function paginate(items) {
  const count = Math.ceil(items.length / 6);
  return Array.from({ length: count }, (_, i) => {
    const start = Math.ceil((i * items.length) / count);
    const end = Math.ceil(((i + 1) * items.length) / count);
    return items
      .slice(start, end)
      .map((item, k) => ({ item, index: start + k }));
  });
}
export function spreadAt(index, count, width) {
  const size = width >= 800 && count > 1 ? 2 : 1;
  const start =
    Math.floor(Math.min(Math.max(index, 0), count - 1) / size) * size;
  return { start, size, end: Math.min(start + size, count) };
}
