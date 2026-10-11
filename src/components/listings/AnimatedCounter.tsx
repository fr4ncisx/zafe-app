"use client";

import { useEffect, useRef, useState } from "react";
import { useInView, useReducedMotion } from "motion/react";
import type { CSSProperties } from "react";

import styles from "./AnimatedCounter.module.css";

const COUNTER_FORMATTER = new Intl.NumberFormat("es-AR");

interface AnimatedCounterProps {
  value: number;
  delay?: number;
  className?: string;
}

interface CounterAnimation {
  fromValue: number;
  targetValue: number;
  isReady: boolean;
}

interface DigitSequence {
  digits: number[];
  startIndex: number;
  targetIndex: number;
}

interface DigitStyle extends CSSProperties {
  "--digit-start": number;
  "--digit-target": number;
}

function normalizeCounterValue(value: number): number {
  return Number.isFinite(value) ? Math.max(0, Math.trunc(value)) : 0;
}

function getDigitSequence(fromDigit: number, targetDigit: number, direction: 1 | -1): DigitSequence {
  const distance =
    direction === 1
      ? (targetDigit - fromDigit + 10) % 10
      : (fromDigit - targetDigit + 10) % 10;

  if (direction === 1) {
    return {
      digits: Array.from({ length: distance + 1 }, (_, index) => (fromDigit + index) % 10),
      startIndex: 0,
      targetIndex: distance,
    };
  }

  return {
    digits: Array.from({ length: distance + 1 }, (_, index) => (targetDigit + index) % 10),
    startIndex: distance,
    targetIndex: 0,
  };
}

export function AnimatedCounter({
  value,
  delay = 0,
  className = "",
}: Readonly<AnimatedCounterProps>) {
  const currentValue = normalizeCounterValue(value);
  const safeDelay = Number.isFinite(delay) ? Math.max(0, delay) : 0;
  const [animation, setAnimation] = useState<CounterAnimation>({
    fromValue: 0,
    targetValue: 0,
    isReady: false,
  });
  const lastAnimatedValueRef = useRef(0);
  const counterRef = useRef<HTMLSpanElement>(null);
  const isInView = useInView(counterRef, { once: true, margin: "0px" });
  const prefersReducedMotion = useReducedMotion();
  const formattedTarget = COUNTER_FORMATTER.format(currentValue);
  const isReady = animation.targetValue === currentValue && animation.isReady;
  const fromValue =
    animation.targetValue === currentValue ? animation.fromValue : animation.targetValue;
  const direction: 1 | -1 = currentValue >= fromValue ? 1 : -1;
  let remainingPlaces = formattedTarget.replace(/\D/gu, "").length;

  useEffect(() => {
    if (!isInView) {
      return;
    }

    if (prefersReducedMotion) {
      const frame = window.requestAnimationFrame(() => {
        lastAnimatedValueRef.current = currentValue;
        setAnimation({ fromValue: currentValue, targetValue: currentValue, isReady: true });
      });

      return () => window.cancelAnimationFrame(frame);
    }

    let firstFrame = 0;
    let secondFrame = 0;
    const timer = window.setTimeout(() => {
      const fromValue = lastAnimatedValueRef.current;
      lastAnimatedValueRef.current = currentValue;
      setAnimation({ fromValue, targetValue: currentValue, isReady: false });

      firstFrame = window.requestAnimationFrame(() => {
        secondFrame = window.requestAnimationFrame(() => {
          setAnimation({ fromValue, targetValue: currentValue, isReady: true });
        });
      });
    }, safeDelay * 1000);

    return () => {
      window.clearTimeout(timer);
      window.cancelAnimationFrame(firstFrame);
      window.cancelAnimationFrame(secondFrame);
    };
  }, [currentValue, isInView, prefersReducedMotion, safeDelay]);

  return (
    <span
      ref={counterRef}
      className={`${styles.counter} tabular-nums ${className}`}
      data-counter-target={formattedTarget}
      data-reduced-motion={prefersReducedMotion ? "true" : undefined}
    >
      <span className={styles.screenReaderValue} aria-live="polite" aria-atomic="true">
        {formattedTarget}
      </span>
      <span className={styles.digits} aria-hidden="true">
        {[...formattedTarget].map((character, index) => {
          if (!/\d/u.test(character)) {
            return (
              <span className={styles.separator} key={`separator-${index}`}>
                {character}
              </span>
            );
          }

          const place = remainingPlaces - 1;
          const targetDigit = Number(character);
          const startDigit = Math.floor(fromValue / 10 ** place) % 10;
          const digitSequence = getDigitSequence(startDigit, targetDigit, direction);
          const isLeadingDigit = place > 0 && fromValue < 10 ** place;
          remainingPlaces -= 1;

          return (
            <span
              className={styles.digitWindow}
              data-leading-digit={isLeadingDigit}
              data-ready={isReady}
              key={`digit-${place}`}
            >
              <span
                className={styles.digitTrack}
                style={
                  {
                    "--digit-start": digitSequence.startIndex,
                    "--digit-target": digitSequence.targetIndex,
                  } as DigitStyle
                }
              >
                {digitSequence.digits.map((digit, sequenceIndex) => (
                  <span className={styles.digitRow} key={`${digit}-${sequenceIndex}`}>
                    {digit}
                  </span>
                ))}
              </span>
            </span>
          );
        })}
      </span>
    </span>
  );
}
