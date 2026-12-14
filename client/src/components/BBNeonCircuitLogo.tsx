import { useId, type CSSProperties } from "react";
import { CYAN_CIRCUIT_TRACES, VIOLET_CIRCUIT_TRACES, type CircuitTrace } from "./circuitTracePaths";
import { CIRCUIT_LIGHTNING_ARCS } from "./circuitLightningPaths";

export function BBNeonCircuitLogo() {
  const gradientId = `bb-spectrum-${useId().replace(/:/g, "")}`;
  const traces = [...CYAN_CIRCUIT_TRACES, ...VIOLET_CIRCUIT_TRACES];
  return <>
    <img
      className="bb-circuit-logo__art"
      src="/bb-circuit-logo.png"
      alt=""
      draggable={false}
    />
    <svg
      className="bb-circuit-current"
      viewBox="0 0 512 512"
      preserveAspectRatio="xMidYMid meet"
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <linearGradient id={gradientId} gradientUnits="userSpaceOnUse" x1="18" y1="480" x2="494" y2="32">
          <stop stopColor="#35ddff" />
          <stop offset=".2" stopColor="#77fff2" />
          <stop offset=".4" stopColor="#a0ff8c" />
          <stop offset=".58" stopColor="#fff5a6" />
          <stop offset=".76" stopColor="#ff83dc" />
          <stop offset="1" stopColor="#bc8aff" />
        </linearGradient>
      </defs>
      <g className="bb-circuit-current__traces">
        {traces.map((trace, index) => <path
          key={index}
          d={trace.d}
          pathLength="100"
          stroke={`url(#${gradientId})`}
          style={{ "--trace-duration": `${trace.duration}s`, "--trace-delay": `${trace.delay}s` } as CSSProperties}
        />)}
      </g>
      <g className="bb-circuit-lightning">
        {CIRCUIT_LIGHTNING_ARCS.map((arc, index) => <path
          key={`arc-${index}`}
          className={`bb-circuit-lightning__arc bb-circuit-lightning__arc--${arc.weight}`}
          d={arc.d}
          pathLength="100"
          stroke={`url(#${gradientId})`}
          style={{ "--arc-duration": `${arc.duration}s`, "--arc-delay": `${arc.delay}s` } as CSSProperties}
        />)}
      </g>
    </svg>
  </>;
}
