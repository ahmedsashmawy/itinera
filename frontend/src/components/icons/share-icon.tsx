"use client";

import { forwardRef, useImperativeHandle, useCallback, useEffect } from "react";
import type { AnimatedIconHandle, AnimatedIconProps } from "./types";
import { m, useAnimate } from "motion/react";

export type ShareIconProps = AnimatedIconProps;

export const ShareIcon = forwardRef<AnimatedIconHandle, ShareIconProps>(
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
    // Accepted for API parity and stripped from `...props`; they have no visual role here.
    void originalColor;
    void _cutoutColor;
    // Light is the solid artwork in one soft tone, with no outline.
    const isLightTone = filledProp === "light";
    const [scope, animate] = useAnimate();

    const start = useCallback(() => {
      if (!scope.current) return;
      // 1. Origin Hub: Compresses slightly then fires outward
      animate(
        ".share-hub",
        {
          scale: [1, 0.88, 1.14, 1],
          fillOpacity: [0, 0.9, 0],
        },
        {
          duration: 0.45,
          times: [0, 0.25, 0.6, 1],
          ease: [0.22, 1, 0.36, 1],
        },
      );

      // 2. Data Packets: Travel from origin (6,12) along the two 30° link vectors
      animate(
        ".share-packet-top",
        {
          x: [0, 6.83],
          y: [0, -3.98],
          opacity: [0, 1, 1, 0],
          scale: [0.5, 1.1, 0.6],
        },
        {
          duration: 0.38,
          delay: 0.06,
          times: [0, 0.2, 0.8, 1],
          ease: [0.16, 1, 0.3, 1],
        },
      );

      animate(
        ".share-packet-bottom",
        {
          x: [0, 6.83],
          y: [0, 3.98],
          opacity: [0, 1, 1, 0],
          scale: [0.5, 1.1, 0.6],
        },
        {
          duration: 0.38,
          delay: 0.12,
          times: [0, 0.2, 0.8, 1],
          ease: [0.16, 1, 0.3, 1],
        },
      );

      // 3. Top & Bottom Receiver Nodes: Absorb the packet momentum along the vector angle & flush with fill
      animate(
        ".share-node-top",
        {
          x: [0, 0.9, 0],
          y: [0, -0.52, 0],
          scale: [1, 1.16, 1],
          fillOpacity: [0, 0.85, 0],
        },
        {
          duration: 0.45,
          delay: 0.24,
          ease: [0.22, 1, 0.36, 1],
        },
      );

      animate(
        ".share-node-bottom",
        {
          x: [0, 0.9, 0],
          y: [0, 0.52, 0],
          scale: [1, 1.16, 1],
          fillOpacity: [0, 0.85, 0],
        },
        {
          duration: 0.45,
          delay: 0.3,
          ease: [0.22, 1, 0.36, 1],
        },
      );
    }, [animate, scope]);

    const stop = useCallback(() => {
      if (!scope.current) return;
      try {
       animate(
        ".share-hub, .share-node-top, .share-node-bottom",
        { scale: 1, x: 0, y: 0, fillOpacity: 0 },
        { duration: 0.25, ease: [0.22, 1, 0.36, 1] },
      );
      animate(
        ".share-packet-top, .share-packet-bottom",
        { opacity: 0, x: 0, y: 0 },
        { duration: 0.15, ease: "easeOut" },
      );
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
        {...props}
      >
        <g opacity={isLightTone ? 0.28 : undefined}>
        {/* Base Structural Link Lines (Remain solid so the icon never flashes broken) */}
        <line x1="8.59" y1="10.49" x2="15.42" y2="6.51" />
        <line x1="8.59" y1="13.51" x2="15.42" y2="17.49" />

        {/* Travelling Signal Packets along the exact link vectors */}
        <m.circle
          className="share-packet-top"
          cx="8.59"
          cy="10.49"
          r="1.3"
          fill={color}
          stroke="none"
          initial={{ opacity: 0 }}
          style={{
            originX: "8.59px", originY: "10.49px",
            transformBox: "view-box",
          }}
        />
        <m.circle
          className="share-packet-bottom"
          cx="8.59"
          cy="13.51"
          r="1.3"
          fill={color}
          stroke="none"
          initial={{ opacity: 0 }}
          style={{
            originX: "8.59px", originY: "13.51px",
            transformBox: "view-box",
          }}
        />

        {/* Central Source Hub Node */}
        <m.circle
          className="share-hub"
          cx="6"
          cy="12"
          r="3"
          fill={color}
          initial={{ fillOpacity: 0 }}
          style={{
            originX: "6px", originY: "12px",
            transformBox: "view-box",
          }}
        />

        {/* Receiver Node Top */}
        <m.circle
          className="share-node-top"
          cx="18"
          cy="5"
          r="3"
          fill={color}
          initial={{ fillOpacity: 0 }}
          style={{
            originX: "18px", originY: "5px",
            transformBox: "view-box",
          }}
        />

        {/* Receiver Node Bottom */}
        <m.circle
          className="share-node-bottom"
          cx="18"
          cy="19"
          r="3"
          fill={color}
          initial={{ fillOpacity: 0 }}
          style={{
            originX: "18px", originY: "19px",
            transformBox: "view-box",
          }}
        />
        </g>
      </m.svg>
    );
  },
);

ShareIcon.displayName = "ShareIcon";
export default ShareIcon;