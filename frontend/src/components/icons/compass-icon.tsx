"use client";

import { forwardRef, useImperativeHandle, useCallback, useEffect } from "react";
import type { AnimatedIconHandle, AnimatedIconProps } from "./types";
import { m, useAnimate } from "motion/react";

export type CompassIconProps = AnimatedIconProps;

export const CompassIcon = forwardRef<AnimatedIconHandle, CompassIconProps>(
  (
    {
      size = 24,
      color = "currentColor",
      strokeWidth = 1.25,
      className = "",
      trigger = "hover",
      filled: filledProp = false,
      originalColor = false,
      onClick,
      cutoutColor: _cutoutColor,
      ...props
    },
    ref,
  ) => {
    // Accepted for API parity and stripped from `...props`; it has no visual role here.
    void _cutoutColor;
    // Light is the solid artwork in one soft tone, with no outline.
    const isLightTone = filledProp === "light";
    const filled = (isLightTone ? "dark" : filledProp) as typeof filledProp;
    // Solid and Light fill fully; Colour keeps the artwork's own tones.
    const isFullFill = (filled === "dark" || filled === true) && !originalColor;
    const [scope, animate] = useAnimate();
    const isSolidDark = (filled === "dark" || filled === true) && !originalColor;
    const isLight = filled === "light" && !originalColor;
    const isFilled = Boolean(filled) && !originalColor;
    const dialStroke = originalColor ? "#0284C7" : color;
    const dialFill = originalColor ? "#0284C7" : isFilled ? color : "none";
    const needleColor = originalColor ? "#EF4444" : isSolidDark ? "var(--snapicon-cutout, var(--color-card, #FFFFFF))" : color;

    const start = useCallback(async () => {
      if (!scope.current) return;
      // Dial housing micro-elastic bounce
      animate(
        ".compass-dial",
        {
          scale: [1, 1.04, 0.98, 1],
        },
        {
          duration: 0.45,
          ease: "easeOut",
        },
      );

      // Magnetic needle: overshoot north, oscillating settling like fluid inertia
      animate(
        ".compass-needle",
        {
          rotate: [0, 85, -35, 18, -6, 0],
        },
        {
          duration: 0.9,
          ease: [0.25, 1, 0.5, 1],
        },
      );
    }, [animate, scope]);

    const stop = useCallback(() => {
      if (!scope.current) return;
      try {
       animate(".compass-dial", { scale: 1 }, { type: "spring", stiffness: 300, damping: 24 });
      animate(".compass-needle", { rotate: 0 }, { type: "spring", stiffness: 300, damping: 24 });
      } catch {}
    }, [animate, scope]);

    useImperativeHandle(ref, () => ({
      startAnimation: start,
      stopAnimation: stop,
    }));

    // trigger="loop": replay continuously until unmounted or trigger changes
    useEffect(() => {
      if (trigger !== "loop") return;
      start();
      const id = setInterval(() => start(), 1800);
      return () => {
        clearInterval(id);
        stop();
      };
    }, [trigger, start, stop]);

    return (
      <m.svg
        ref={scope}
        xmlns="http://www.w3.org/2000/svg"
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        stroke={color}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
        className={`inline-block select-none ${className}`}
        onHoverStart={trigger === "hover" ? start : undefined}
        onHoverEnd={trigger === "hover" ? stop : undefined}
        onClick={(e: React.MouseEvent<SVGSVGElement>) => {
          if (trigger === "click") start();
          onClick?.(e);
        }}
        style={{ overflow: "visible" }}
        {...props}
      >
        <g opacity={isLightTone ? 0.28 : undefined}>
        {/* Outer Dial Circle */}
        <m.circle
          className="compass-dial"
          cx="12"
          cy="12"
          r="10"
          stroke={dialStroke}
          fill={dialFill}
          fillOpacity={isFullFill ? 1 : originalColor ? 0.35 : isLight ? 0.22 : 1}
          strokeWidth={strokeWidth}
          style={{ transformBox: "view-box", originX: "12px", originY: "12px" }}
        />

        {/* Magnetic Needle Diamond - Dark in light state, cutout in dark state */}
        <m.polygon
          className="compass-needle"
          points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76"
          fill={isLight ? color : isSolidDark ? needleColor : "none"}
          stroke={isLight ? color : needleColor}
          strokeWidth={strokeWidth}
          data-cutout={isSolidDark ? "both" : undefined}
          style={{ transformBox: "view-box", originX: "12px", originY: "12px" }}
        />
        </g>
      </m.svg>
    );
  },
);

CompassIcon.displayName = "CompassIcon";
export default CompassIcon;
