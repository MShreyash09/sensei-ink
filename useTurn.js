import { useLayoutEffect, useRef, useState } from "react";
import { commitTurn, fold } from "./curl";

export function useTurn(book, start, size, count, go, width) {
  const drag = useRef(null),
    anim = useRef(null);
  const [turn, setTurn] = useState(null);
  const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
  function clear() {
    cancelAnimationFrame(anim.current);
    anim.current = null;
    drag.current = null;
    setTurn(null);
  }
  useLayoutEffect(() => {
    clear();
    return () => cancelAnimationFrame(anim.current);
  }, [width, count]);
  function finish(dir) {
    clear();
    if (dir) {
      go(start + dir * size);
      book.current.closest("main").scrollTop = 0;
    }
  }
  function settle(dir, p = 0, lift = 0, commit = true) {
    if (anim.current) return;
    if (reduced()) {
      finish(commit ? dir : 0);
      return;
    }
    const t0 = performance.now();
    const duration = commit ? 620 * (1 - p * 0.6) : 240;
    function frame(t) {
      const k = Math.max(0, Math.min(1, (t - t0) / duration));
      if (k === 1) {
        finish(commit ? dir : 0);
        return;
      }
      const eased = k * k * (3 - 2 * k);
      const progress = p + ((commit ? 1 : 0) - p) * eased;
      setTurn({
        dir,
        p: progress,
        lift:
          lift * (1 - k) + Math.sin(Math.PI * k) * Math.min(width * 0.16, 155),
      });
      anim.current = requestAnimationFrame(frame);
    }
    anim.current = requestAnimationFrame(frame);
  }
  function flip(dir) {
    if (drag.current || start + dir * size < 0 || start + dir * size >= count)
      return;
    settle(dir);
  }
  function handlers(dir) {
    const release = (e) => {
      const g = drag.current;
      if (!g || g.id !== e.pointerId) return;
      drag.current = null;
      const commit = commitTurn(
        dir * (g.x - e.clientX),
        e.clientY - g.y,
        performance.now() - g.time < 100 ? g.speed : 0,
        e.type !== "pointerup",
      );
      settle(dir, g.p, g.lift, commit);
    };
    return {
      onPointerDown(e) {
        if (anim.current || drag.current || e.button !== 0) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        const w = book.current.querySelector(".leaf").offsetWidth;
        drag.current = {
          x: e.clientX,
          y: e.clientY,
          id: e.pointerId,
          w,
          p: 0,
          lift: 0,
          last: e.clientX,
          time: performance.now(),
          speed: 0,
        };
      },
      onPointerMove(e) {
        const g = drag.current;
        if (!g || e.pointerId !== g.id) return;
        const now = performance.now();
        g.speed = (dir * (g.last - e.clientX)) / Math.max(1, now - g.time);
        g.last = e.clientX;
        g.time = now;
        g.p = Math.max(
          0,
          Math.min(0.995, (dir * (g.x - e.clientX)) / (2 * g.w)),
        );
        g.lift =
          Math.max(0, g.y - e.clientY) + Math.sin(g.p * Math.PI) * g.w * 0.19;
        if (!reduced()) setTurn({ dir, p: g.p, lift: g.lift });
      },
      onPointerCancel: release,
      onPointerUp: release,
      onLostPointerCapture: release,
      onClick: (e) => {
        if (e.detail === 0) flip(dir);
      },
    };
  }
  const node = book.current?.querySelector(".leaf");
  if (!turn || !node) return { handlers, flip };
  const { dir, p, lift } = turn;
  const { matrix, angle, cut } = fold(
    node.offsetWidth,
    node.offsetHeight,
    dir,
    p,
    lift,
  );
  const r = Math.max(
    1,
    Math.sin(p * Math.PI) * Math.min(68, node.offsetWidth * 0.14),
  );
  const gradient = (deg, colors) =>
    "linear-gradient(" + deg + "deg," + colors + ")";
  const front = {
    maskImage: gradient(
      angle,
      "black " + (cut - 1) + "px,transparent " + cut + "px",
    ),
  };
  const back = {
    transform: "matrix(" + matrix.join(",") + ")",
    maskImage: gradient(
      -angle,
      "transparent " + (cut - 1) + "px,black " + cut + "px",
    ),
  };
  const shade = gradient(
    -angle,
    "#21181099 " +
      cut +
      "px,#fff8 " +
      (cut + r * 0.45) +
      "px,#20171821 " +
      (cut + r * 1.3) +
      "px,transparent " +
      (cut + 2 * r) +
      "px",
  );
  const cast = gradient(
    angle,
    "transparent " +
      (cut - r) +
      "px,#130d0966 " +
      cut +
      "px,transparent " +
      (cut + 1.4 * r) +
      "px",
  );
  return {
    handlers,
    flip,
    folding: { front, back, shade, cast, dir, target: start + dir * size },
  };
}
