// The fold is the perpendicular bisector of the resting corner and the dragged corner.
// The reflection, composed with a mirror, makes the reverse side readable as it lands.
export function fold(w, h, dir, progress, lift) {
  const p = Math.max(0.0001, Math.min(1, progress));
  const dx = dir * 2 * w * p;
  const dy = Math.min(
    h * 0.32,
    Math.max(0, lift),
    Math.abs(dx) * 0.94,
    Math.abs(dx) * (1 - p) * 1.35,
  );
  const length = Math.hypot(dx, dy),
    x = dx / length,
    y = dy / length;
  const cx = dir === 1 ? w : 0;
  const d = x * cx + y * h - length / 2;
  const a = 1 - 2 * x * x,
    b = -2 * x * y,
    c = 1 - 2 * y * y;
  const matrix = [-a, -b, b, c, a * w + 2 * d * x, b * w + 2 * d * y];
  // Gradient distances start at the projection of the rectangle's nearest vertex.
  return {
    matrix,
    angle: (Math.atan2(y, x) * 180) / Math.PI + 90,
    cut: d - Math.min(0, w * x),
    x,
    y,
    d,
  };
}
export function commitTurn(distance, dy, velocity, cancelled) {
  return (
    !cancelled &&
    (Math.hypot(distance, dy) < 7 ||
      distance > 42 ||
      (distance > 16 && velocity > 0.5))
  );
}
