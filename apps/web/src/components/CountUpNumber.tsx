"use client";

import { animate, useReducedMotion } from "motion/react";
import { useEffect, useState } from "react";

interface CountUpNumberProps {
  value: number;
  decimals?: number;
  durationSec?: number;
  suffix?: string;
}

export function CountUpNumber({
  value,
  decimals = 0,
  durationSec = 0.6,
  suffix = "",
}: CountUpNumberProps) {
  const prefersReducedMotion = useReducedMotion();
  const [displayValue, setDisplayValue] = useState(
    prefersReducedMotion ? value : 0
  );

  useEffect(() => {
    if (prefersReducedMotion) {
      setDisplayValue(value);
      return;
    }
    const controls = animate(0, value, {
      duration: durationSec,
      ease: "easeOut",
      onUpdate: (latest) => setDisplayValue(latest),
    });
    return () => controls.stop();
  }, [value, durationSec, prefersReducedMotion]);

  const formatted =
    decimals === 0
      ? Math.round(displayValue).toString()
      : displayValue.toFixed(decimals);

  // When animation is done or reduced motion is enabled, render exact value
  const exactFormatted =
    decimals === 0 ? String(value) : value.toFixed(decimals);

  return (
    <span>
      {(prefersReducedMotion ? exactFormatted : formatted)}
      {suffix}
    </span>
  );
}
