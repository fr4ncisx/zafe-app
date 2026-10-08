"use client";

import { useEffect, useRef } from "react";

interface AnimatedCounterProps {
  value: number;
  duration?: number;
  className?: string;
}

export function AnimatedCounter({
  value,
  duration = 800,
  className = "",
}: Readonly<AnimatedCounterProps>) {
  const spanRef = useRef<HTMLSpanElement>(null);
  const previousValueRef = useRef(0);
  const frameRef = useRef(0);

  useEffect(() => {
    const node = spanRef.current;
    if (!node) {
      return;
    }

    const startValue = previousValueRef.current;
    const targetValue = value;
    previousValueRef.current = targetValue;

    if (startValue === targetValue) {
      node.textContent = String(targetValue);
      return;
    }

    const prefersReducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (prefersReducedMotion) {
      node.textContent = String(targetValue);
      return;
    }

    const startTime = performance.now();

    const animate = (currentTime: number) => {
      const elapsed = currentTime - startTime;
      const progress = Math.min(elapsed / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      const current = Math.round(startValue + (targetValue - startValue) * eased);

      node.textContent = String(current);

      if (progress < 1) {
        frameRef.current = requestAnimationFrame(animate);
      }
    };

    frameRef.current = requestAnimationFrame(animate);

    return () => {
      if (frameRef.current) {
        cancelAnimationFrame(frameRef.current);
      }
    };
  }, [value, duration]);

  return (
    <span ref={spanRef} className={`tabular-nums ${className}`}>
      {value}
    </span>
  );
}
