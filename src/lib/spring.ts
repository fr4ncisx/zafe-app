const STIFFNESS = 300;
const DAMPING = 26;

export function calculateSpringPosition(seconds: number): number {
  const w0 = Math.sqrt(STIFFNESS);
  const z = DAMPING / (2 * Math.sqrt(STIFFNESS));
  const wd = w0 * Math.sqrt(1 - z * z);
  return (
    1 -
    Math.exp(-z * w0 * seconds) *
      (Math.cos(wd * seconds) + ((z * w0) / wd) * Math.sin(wd * seconds))
  );
}

export function runSpringMorph(
  element: HTMLElement,
  originRect: DOMRect | null,
  durationMs = 310,
  onComplete?: () => void,
): () => void {
  const prefersReduced = window.matchMedia(
    "(prefers-reduced-motion: reduce)",
  ).matches;

  if (prefersReduced || !originRect) {
    element.style.transform = "";
    element.style.borderRadius = "";
    onComplete?.();
    return () => {};
  }

  const targetRect = element.getBoundingClientRect();
  const tx = originRect.left - targetRect.left;
  const ty = originRect.top - targetRect.top;
  const sx = originRect.width / Math.max(1, targetRect.width);
  const sy = originRect.height / Math.max(1, targetRect.height);

  let frameId = 0;
  const startTime = performance.now();
  const children = Array.from(element.children) as HTMLElement[];

  function step(currentTime: number) {
    const elapsed = currentTime - startTime;
    const ended = elapsed >= durationMs;

    if (ended) {
      element.style.transform = "";
      element.style.borderRadius = "";
      children.forEach((child) => {
        child.style.opacity = "";
      });
      onComplete?.();
      return;
    }

    const progress = calculateSpringPosition(elapsed / 1000);
    element.style.transform = `translate(${tx * (1 - progress)}px, ${
      ty * (1 - progress)
    }px) scale(${sx + (1 - sx) * progress}, ${sy + (1 - sy) * progress})`;

    const clamped = Math.max(0, Math.min(1, progress));
    element.style.borderRadius = `${999 - 983 * clamped}px`;

    const opacity = Math.max(0, Math.min(1, (progress - 0.45) / 0.45));
    children.forEach((child) => {
      child.style.opacity = String(opacity);
    });

    frameId = requestAnimationFrame(step);
  }

  frameId = requestAnimationFrame(step);

  return () => {
    cancelAnimationFrame(frameId);
    element.style.transform = "";
    element.style.borderRadius = "";
    children.forEach((child) => {
      child.style.opacity = "";
    });
  };
}
