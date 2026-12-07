import React, { useMemo } from 'react';
import {
  QuestionVisual,
  SolidGeometryVertex3D,
} from '../types';
import RichMathText, { MathFormula } from './RichMathText';

interface MathVisualRendererProps {
  visual: QuestionVisual;
  compact?: boolean;
}

/**
 * Safe mathematical expression evaluator (no eval/Function with arbitrary code).
 * Parses standard textbook expressions: x, +, -, *, /, ^, (), sin, cos, tan, sqrt, abs, ln, log, exp, pi, e.
 */
function evaluateMathExpr(rawExpr: string, xVal: number): number {
  const tokens = tokenizeMathExpr(rawExpr);
  if (tokens.length === 0) return NaN;

  let pos = 0;

  const peek = () => tokens[pos];
  const consume = () => tokens[pos++];

  const parseExpression = (): number => {
    let left = parseTerm();
    while (peek() === '+' || peek() === '-') {
      const op = consume();
      const right = parseTerm();
      left = op === '+' ? left + right : left - right;
    }
    return left;
  };

  const parseTerm = (): number => {
    let left = parsePower();
    while (peek() === '*' || peek() === '/') {
      const op = consume();
      const right = parsePower();
      if (op === '*') left *= right;
      else left = Math.abs(right) < 1e-12 ? NaN : left / right;
    }
    return left;
  };

  const parsePower = (): number => {
    let base = parseUnary();
    if (peek() === '^') {
      consume();
      const exp = parsePower();
      // Handle real cube roots / odd roots of negative numbers cleanly
      if (base < 0 && !Number.isInteger(exp)) {
        const inv = 1 / exp;
        if (Math.abs(inv - Math.round(inv)) < 1e-6 && Math.round(inv) % 2 !== 0) {
          return -Math.pow(-base, exp);
        }
        return NaN;
      }
      base = Math.pow(base, exp);
    }
    return base;
  };

  const parseUnary = (): number => {
    if (peek() === '+') {
      consume();
      return parseUnary();
    }
    if (peek() === '-') {
      consume();
      return -parseUnary();
    }
    return parsePrimary();
  };

  const parsePrimary = (): number => {
    const tok = peek();
    if (tok === undefined) return NaN;

    if (tok === '(') {
      consume();
      const val = parseExpression();
      if (peek() === ')') consume();
      return val;
    }

    if (/^[0-9.]+$/.test(tok)) {
      consume();
      return parseFloat(tok);
    }

    if (tok === 'x') {
      consume();
      return xVal;
    }
    if (tok === 'pi') {
      consume();
      return Math.PI;
    }
    if (tok === 'e') {
      consume();
      return Math.E;
    }

    // Functions
    if (/^[a-z]+$/.test(tok)) {
      const fn = consume();
      let arg: number;
      if (peek() === '(') {
        consume();
        arg = parseExpression();
        if (peek() === ')') consume();
      } else {
        arg = parseUnary();
      }
      switch (fn) {
        case 'sin': return Math.sin(arg);
        case 'cos': return Math.cos(arg);
        case 'tan': return Math.tan(arg);
        case 'cot': return 1 / Math.tan(arg);
        case 'sqrt': return arg < 0 ? NaN : Math.sqrt(arg);
        case 'cbrt': return Math.cbrt(arg);
        case 'abs': return Math.abs(arg);
        case 'ln': return arg <= 0 ? NaN : Math.log(arg);
        case 'log': return arg <= 0 ? NaN : Math.log10(arg);
        case 'exp': return Math.exp(arg);
        default: return NaN;
      }
    }

    consume();
    return NaN;
  };

  try {
    return parseExpression();
  } catch {
    return NaN;
  }
}

function tokenizeMathExpr(raw: string): string[] {
  const s = (raw || '')
    .toLowerCase()
    .replace(/\\cdot|\\times/g, '*')
    .replace(/\\pi/g, 'pi')
    .replace(/\\sqrt/g, 'sqrt')
    .replace(/\s+/g, '');

  const rawTokens: string[] = [];
  let i = 0;
  while (i < s.length) {
    const ch = s[i];
    if (/[0-9.]/.test(ch)) {
      let num = ch;
      i++;
      while (i < s.length && /[0-9.]/.test(s[i])) {
        num += s[i++];
      }
      rawTokens.push(num);
    } else if (/[a-z]/.test(ch)) {
      let word = ch;
      i++;
      while (i < s.length && /[a-z]/.test(s[i])) {
        word += s[i++];
      }
      rawTokens.push(word);
    } else if ('+-*/^()'.includes(ch)) {
      rawTokens.push(ch);
      i++;
    } else {
      i++;
    }
  }

  // Insert implicit multiplication (e.g., 2x -> 2 * x, 2(x+1) -> 2 * (x+1), xsin(x) -> x * sin(x))
  const out: string[] = [];
  const isValueEnd = (t: string) => /^[0-9.]+$/.test(t) || t === 'x' || t === 'pi' || t === 'e' || t === ')';
  const isValueStart = (t: string) => /^[a-z]+$/.test(t) || t === '(';

  for (let k = 0; k < rawTokens.length; k++) {
    const curr = rawTokens[k];
    if (out.length > 0 && isValueEnd(out[out.length - 1]) && isValueStart(curr)) {
      out.push('*');
    }
    out.push(curr);
  }
  return out;
}

function buildCurvePaths(
  expr: string,
  xMin: number,
  xMax: number,
  yMin: number,
  yMax: number,
  toSvgX: (x: number) => number,
  toSvgY: (y: number) => number,
  samples = 720
): string[] {
  const paths: string[] = [];
  let currentPts: Array<[number, number]> = [];
  const ySpan = yMax - yMin;
  const padY = ySpan * 0.12;
  const clipLow = yMin - padY;
  const clipHigh = yMax + padY;

  const isInside = (y: number) => Number.isFinite(y) && y >= clipLow && y <= clipHigh;

  const flush = () => {
    if (currentPts.length >= 2) {
      const d = currentPts
        .map(([sx, sy], idx) => `${idx === 0 ? 'M' : 'L'}${sx.toFixed(2)},${sy.toFixed(2)}`)
        .join(' ');
      paths.push(d);
    }
    currentPts = [];
  };

  let prevX = NaN;
  let prevY = NaN;
  let prevIn = false;

  for (let i = 0; i <= samples; i++) {
    const x = xMin + ((xMax - xMin) * i) / samples;
    const y = evaluateMathExpr(expr, x);
    const currIn = isInside(y);

    // Detect vertical asymptote or large jump discontinuity
    const hugeJump =
      Number.isFinite(prevY) &&
      Number.isFinite(y) &&
      Math.abs(y - prevY) > ySpan * 0.95 &&
      (prevY > yMax || prevY < yMin || y > yMax || y < yMin || Math.abs(y - prevY) > ySpan * 1.4);

    if (hugeJump) {
      flush();
      if (currIn) {
        currentPts.push([toSvgX(x), toSvgY(y)]);
      }
    } else if (currIn) {
      if (!prevIn && Number.isFinite(prevY) && Math.abs(y - prevY) < ySpan * 2.5) {
        // Interpolate exact boundary entry so branch smoothly touches top/bottom clip edge
        const boundaryY = prevY > clipHigh ? clipHigh : clipLow;
        const t = (boundaryY - prevY) / (y - prevY);
        if (t >= 0 && t <= 1) {
          const bx = prevX + t * (x - prevX);
          currentPts.push([toSvgX(bx), toSvgY(boundaryY)]);
        }
      }
      currentPts.push([toSvgX(x), toSvgY(y)]);
    } else {
      if (prevIn && Number.isFinite(y) && Math.abs(y - prevY) < ySpan * 2.5) {
        // Interpolate exact boundary exit so branch smoothly reaches top/bottom clip edge
        const boundaryY = y > clipHigh ? clipHigh : clipLow;
        const t = (boundaryY - prevY) / (y - prevY);
        if (t >= 0 && t <= 1) {
          const bx = prevX + t * (x - prevX);
          currentPts.push([toSvgX(bx), toSvgY(boundaryY)]);
        }
      }
      flush();
    }

    prevX = x;
    prevY = y;
    prevIn = currIn;
  }
  flush();
  return paths;
}

/* ============================================================================
 * 1. GRAPH RENDERER (ĐỒ THỊ HÀM SỐ CHUẨN SGK CHÂN TRỜI SÁNG TẠO)
 * ========================================================================== */
function GraphView({ visual, compact }: { visual: QuestionVisual; compact?: boolean }) {
  // Support both xRange/yRange and legacy xMin/xMax/yMin/yMax
  const vAny = visual as unknown as Record<string, any>;
  const [xMin, xMax]: [number, number] =
    visual.xRange ||
    (typeof vAny.xMin === 'number' && typeof vAny.xMax === 'number' ? [vAny.xMin, vAny.xMax] : [-4, 4]);
  const [yMin, yMax]: [number, number] =
    visual.yRange ||
    (typeof vAny.yMin === 'number' && typeof vAny.yMax === 'number' ? [vAny.yMin, vAny.yMax] : [-4, 4]);

  // Balanced textbook coordinate frame proportion
  const W = 460;
  const H = compact ? 310 : 356;
  const pad = { top: 32, right: 34, bottom: 28, left: 34 };
  const plotW = W - pad.left - pad.right;
  const plotH = H - pad.top - pad.bottom;

  const toSvgX = (x: number) => pad.left + ((x - xMin) / (xMax - xMin)) * plotW;
  const toSvgY = (y: number) => H - pad.bottom - ((y - yMin) / (yMax - yMin)) * plotH;
  const toPctX = (sx: number) => `${(sx / W) * 100}%`;
  const toPctY = (sy: number) => `${(sy / H) * 100}%`;

  const originX = toSvgX(0);
  const originY = toSvgY(0);
  const clampedOriginX = Math.max(pad.left, Math.min(W - pad.right, originX));
  const clampedOriginY = Math.max(pad.top, Math.min(H - pad.bottom, originY));

  // Normalize asymptotes (supports both { type: 'vertical', value } and { axis: 'x', value })
  const normalizedAsymptotes = (visual.asymptotes || []).map((rawA) => {
    const aAny = rawA as unknown as Record<string, any>;
    const type: 'vertical' | 'horizontal' | 'oblique' =
      rawA.type || (aAny.axis === 'x' ? 'vertical' : aAny.axis === 'y' ? 'horizontal' : 'oblique');
    return {
      ...rawA,
      type,
      color: rawA.color || '#2563eb', // Classic SGK textbook blue asymptote
    };
  });

  const vAsyms = normalizedAsymptotes.filter((a) => a.type === 'vertical' && a.value !== undefined);
  const hAsyms = normalizedAsymptotes.filter((a) => a.type === 'horizontal' && a.value !== undefined);

  // Integer tick marks along axes (clean subtle textbook notches)
  const intXTicks: number[] = [];
  const xStep = xMax - xMin > 12 ? 2 : 1;
  for (let x = Math.ceil(xMin); x <= Math.floor(xMax); x += xStep) {
    if (x !== 0 && x > xMin + 0.05 && x < xMax - 0.05) intXTicks.push(x);
  }
  const intYTicks: number[] = [];
  const yStep = yMax - yMin > 12 ? 2 : 1;
  for (let y = Math.ceil(yMin); y <= Math.floor(yMax); y += yStep) {
    if (y !== 0 && y > yMin + 0.05 && y < yMax - 0.05) intYTicks.push(y);
  }

  // Decide which tick labels to display (explicit textbook ticks OR clean auto ticks)
  const labeledXTicks = useMemo(() => {
    if (visual.xTicks && visual.xTicks.length > 0) {
      return visual.xTicks.map((t) =>
        typeof t === 'number'
          ? { value: t, label: String(t), side: 'default' as const }
          : { value: t.value, label: t.label ?? String(t.value), side: t.side || ('default' as const) }
      );
    }
    return intXTicks
      .filter((x) => !vAsyms.some((a) => Math.abs((a.value ?? 0) - x) < 0.28))
      .map((x) => ({ value: x, label: String(x), side: 'default' as const }));
  }, [visual.xTicks, intXTicks, vAsyms]);

  const labeledYTicks = useMemo(() => {
    if (visual.yTicks && visual.yTicks.length > 0) {
      return visual.yTicks.map((t) =>
        typeof t === 'number'
          ? { value: t, label: String(t), side: 'default' as const }
          : { value: t.value, label: t.label ?? String(t.value), side: t.side || ('default' as const) }
      );
    }
    return intYTicks
      .filter((y) => !hAsyms.some((a) => Math.abs((a.value ?? 0) - y) < 0.28))
      .map((y) => ({ value: y, label: String(y), side: 'default' as const }));
  }, [visual.yTicks, intYTicks, hAsyms]);

  // Auto-detect symmetry center I for hyperbolas (1 vertical + 1 horizontal asymptote) if not explicitly provided
  const hasExplicitCenter = (visual.points || []).some((p) => p.isCenter || p.label === 'I');
  const autoCenter =
    !hasExplicitCenter && vAsyms.length === 1 && hAsyms.length === 1
      ? { x: vAsyms[0].value!, y: hAsyms[0].value! }
      : null;

  // SGK Chân trời sáng tạo palette: primary curve is crisp red (#dc2626)
  const palette = ['#dc2626', '#2563eb', '#059669', '#7c3aed'];
  const uid = useMemo(() => Math.random().toString(36).slice(2, 8), []);
  const clipId = `graph-clip-${uid}`;
  const arrowId = `axis-stealth-${uid}`;

  // Place origin label O cleanly away from any asymptote or tick
  const oOnLeft = !vAsyms.some((a) => (a.value ?? 0) < 0 && (a.value ?? 0) > -0.8);
  const oBelow = !hAsyms.some((a) => (a.value ?? 0) < 0 && (a.value ?? 0) > -0.7);
  const originLabelX = clampedOriginX + (oOnLeft ? -11 : 10);
  const originLabelY = clampedOriginY + (oBelow ? 12 : -11);

  return (
    <div className="flex flex-col items-center w-full">
      <div
        className="relative w-full max-w-[460px] bg-white select-none"
        style={{ aspectRatio: `${W} / ${H}` }}
      >
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="w-full h-full block overflow-visible"
          role="img"
          aria-label={visual.title || 'Đồ thị hàm số'}
        >
          <defs>
            <clipPath id={clipId}>
              <rect x={pad.left} y={pad.top} width={plotW} height={plotH} />
            </clipPath>
            {/* Sleek TikZ/SGK stealth arrowhead */}
            <marker
              id={arrowId}
              viewBox="0 0 10 10"
              refX="8.5"
              refY="5"
              markerWidth="6.5"
              markerHeight="6.5"
              orient="auto"
            >
              <path d="M 0.5 1.2 L 9.5 5 L 0.5 8.8 L 2.8 5 Z" fill="#111827" />
            </marker>
          </defs>

          {/* Optional subtle grid (OFF by default for pure SGK printed look) */}
          {visual.showGrid && (
            <g>
              {intXTicks.map((x) => (
                <line
                  key={`gx-${x}`}
                  x1={toSvgX(x)}
                  y1={pad.top}
                  x2={toSvgX(x)}
                  y2={H - pad.bottom}
                  stroke="#f1f5f9"
                  strokeWidth="0.9"
                />
              ))}
              {intYTicks.map((y) => (
                <line
                  key={`gy-${y}`}
                  x1={pad.left}
                  y1={toSvgY(y)}
                  x2={W - pad.right}
                  y2={toSvgY(y)}
                  stroke="#f1f5f9"
                  strokeWidth="0.9"
                />
              ))}
            </g>
          )}

          {/* Clipped Asymptotes & Function Curves */}
          <g clipPath={`url(#${clipId})`}>
            {/* Asymptotes — crisp solid blue lines (as in SGK Chân trời sáng tạo Hình 3 & Hình 4) */}
            {normalizedAsymptotes.map((a, idx) => {
              const dash = a.dashed ? '5 4' : undefined;
              if (a.type === 'vertical' && a.value !== undefined) {
                const sx = toSvgX(a.value);
                return (
                  <line
                    key={`asym-${idx}`}
                    x1={sx}
                    y1={pad.top}
                    x2={sx}
                    y2={H - pad.bottom}
                    stroke={a.color}
                    strokeWidth="1.25"
                    strokeDasharray={dash}
                  />
                );
              }
              if (a.type === 'horizontal' && a.value !== undefined) {
                const sy = toSvgY(a.value);
                return (
                  <line
                    key={`asym-${idx}`}
                    x1={pad.left}
                    y1={sy}
                    x2={W - pad.right}
                    y2={sy}
                    stroke={a.color}
                    strokeWidth="1.25"
                    strokeDasharray={dash}
                  />
                );
              }
              if (a.type === 'oblique' && a.slope !== undefined) {
                const b = a.intercept || 0;
                return (
                  <line
                    key={`asym-${idx}`}
                    x1={toSvgX(xMin)}
                    y1={toSvgY(a.slope * xMin + b)}
                    x2={toSvgX(xMax)}
                    y2={toSvgY(a.slope * xMax + b)}
                    stroke={a.color}
                    strokeWidth="1.25"
                    strokeDasharray={dash}
                  />
                );
              }
              return null;
            })}

            {/* Function Curves — smooth textbook red strokes */}
            {(visual.functions || []).map((fn, idx) => {
              const [dMin, dMax] = fn.domain || [xMin, xMax];
              const paths = buildCurvePaths(fn.expr, dMin, dMax, yMin, yMax, toSvgX, toSvgY);
              const strokeColor = fn.color || palette[idx % palette.length];
              return (
                <g key={`fn-${idx}`}>
                  {paths.map((d, pi) => (
                    <path
                      key={pi}
                      d={d}
                      fill="none"
                      stroke={strokeColor}
                      strokeWidth="1.9"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeDasharray={fn.dashed ? '5 4' : undefined}
                    />
                  ))}
                </g>
              );
            })}
          </g>

          {/* Coordinate Axes Ox, Oy (drawn cleanly with stealth arrowheads) */}
          <line
            x1={pad.left - 6}
            y1={clampedOriginY}
            x2={W - pad.right + 14}
            y2={clampedOriginY}
            stroke="#111827"
            strokeWidth="1.25"
            markerEnd={`url(#${arrowId})`}
          />
          <line
            x1={clampedOriginX}
            y1={H - pad.bottom + 6}
            x2={clampedOriginX}
            y2={pad.top - 14}
            stroke="#111827"
            strokeWidth="1.25"
            markerEnd={`url(#${arrowId})`}
          />

          {/* Short crisp textbook notches along Ox and Oy */}
          {intXTicks.map((x) => (
            <line
              key={`nx-${x}`}
              x1={toSvgX(x)}
              y1={clampedOriginY - 2.6}
              x2={toSvgX(x)}
              y2={clampedOriginY + 2.6}
              stroke="#111827"
              strokeWidth="1.05"
            />
          ))}
          {intYTicks.map((y) => (
            <line
              key={`ny-${y}`}
              x1={clampedOriginX - 2.6}
              y1={toSvgY(y)}
              x2={clampedOriginX + 2.6}
              y2={toSvgY(y)}
              stroke="#111827"
              strokeWidth="1.05"
            />
          ))}

          {/* Extra notches for non-integer explicit textbook ticks (e.g. 1/2, 2/3) */}
          {labeledXTicks
            .filter((t) => !Number.isInteger(t.value))
            .map((t, i) => (
              <line
                key={`nxf-${i}`}
                x1={toSvgX(t.value)}
                y1={clampedOriginY - 2.6}
                x2={toSvgX(t.value)}
                y2={clampedOriginY + 2.6}
                stroke="#111827"
                strokeWidth="1.05"
              />
            ))}
          {labeledYTicks
            .filter((t) => !Number.isInteger(t.value))
            .map((t, i) => (
              <line
                key={`nyf-${i}`}
                x1={clampedOriginX - 2.6}
                y1={toSvgY(t.value)}
                x2={clampedOriginX + 2.6}
                y2={toSvgY(t.value)}
                stroke="#111827"
                strokeWidth="1.05"
              />
            ))}

          {/* Special Points with textbook dashed projections & neat dots */}
          {(visual.points || []).map((pt, idx) => {
            const sx = toSvgX(pt.x);
            const sy = toSvgY(pt.y);
            const onAxisX = Math.abs(pt.y) < 1e-6;
            const onAxisY = Math.abs(pt.x) < 1e-6;
            return (
              <g key={`pt-${idx}`}>
                {pt.projectAxes !== false && !pt.isCenter && !onAxisX && !onAxisY && (
                  <>
                    <line
                      x1={sx}
                      y1={sy}
                      x2={sx}
                      y2={clampedOriginY}
                      stroke="#334155"
                      strokeWidth="1.0"
                      strokeDasharray="3.5 3"
                    />
                    <line
                      x1={sx}
                      y1={sy}
                      x2={clampedOriginX}
                      y2={sy}
                      stroke="#334155"
                      strokeWidth="1.0"
                      strokeDasharray="3.5 3"
                    />
                  </>
                )}
                {!pt.hideDot && (
                  <circle
                    cx={sx}
                    cy={sy}
                    r={pt.isCenter ? '2.2' : '2.4'}
                    fill={pt.isCenter ? '#2563eb' : '#dc2626'}
                  />
                )}
              </g>
            );
          })}

          {/* Auto symmetry center dot */}
          {autoCenter && (
            <circle
              cx={toSvgX(autoCenter.x)}
              cy={toSvgY(autoCenter.y)}
              r="2.2"
              fill="#2563eb"
            />
          )}
        </svg>

        {/* KaTeX HTML Overlay Layer — razor-sharp stacked fractions & math labels */}
        <div className="absolute inset-0 pointer-events-none text-slate-950 leading-none">
          {/* Axis Labels x, y, O */}
          <div
            className="absolute -translate-x-1/2 text-[13px] sm:text-sm"
            style={{ left: toPctX(W - pad.right + 12), top: toPctY(clampedOriginY + 7) }}
          >
            <MathFormula latex="x" />
          </div>
          <div
            className="absolute -translate-x-full -translate-y-1/2 pr-1.5 text-[13px] sm:text-sm"
            style={{ left: toPctX(clampedOriginX - 4), top: toPctY(pad.top - 10) }}
          >
            <MathFormula latex="y" />
          </div>
          <div
            className="absolute -translate-x-1/2 -translate-y-1/2 text-[12px] sm:text-[13px]"
            style={{ left: toPctX(originLabelX), top: toPctY(originLabelY) }}
          >
            <MathFormula latex="O" />
          </div>

          {/* X-axis tick labels (supports stacked fractions like \dfrac{1}{2}) */}
          {labeledXTicks.map((t, i) => {
            const sx = toSvgX(t.value);
            const isFrac = t.label.includes('frac');
            const isOpposite = t.side === 'opposite';
            const sy = isOpposite
              ? clampedOriginY - (isFrac ? 22 : 13)
              : clampedOriginY + (isFrac ? 22 : 13);
            return (
              <div
                key={`lxt-${i}`}
                className={`absolute -translate-x-1/2 -translate-y-1/2 whitespace-nowrap ${
                  isFrac ? 'text-[11px] sm:text-[12px]' : 'text-[11px] sm:text-[12px]'
                }`}
                style={{ left: toPctX(sx), top: toPctY(sy) }}
              >
                <MathFormula latex={t.label} />
              </div>
            );
          })}

          {/* Y-axis tick labels (supports stacked fractions like \dfrac{2}{3}) */}
          {labeledYTicks.map((t, i) => {
            const sy = toSvgY(t.value);
            const isOpposite = t.side === 'opposite';
            const sx = isOpposite ? clampedOriginX + 7 : clampedOriginX - 7;
            return (
              <div
                key={`lyt-${i}`}
                className={`absolute -translate-y-1/2 whitespace-nowrap text-[11px] sm:text-[12px] ${
                  isOpposite ? 'translate-x-0 text-left' : '-translate-x-full text-right'
                }`}
                style={{ left: toPctX(sx), top: toPctY(sy) }}
              >
                <MathFormula latex={t.label} />
              </div>
            );
          })}

          {/* Asymptote Equation Labels in textbook blue (e.g. x = -1, y = 2, x = -3/2, y = -1/2) */}
          {normalizedAsymptotes.map((a, idx) => {
            if (!a.label) return null;
            if (a.type === 'vertical' && a.value !== undefined) {
              const sx = toSvgX(a.value);
              const side = a.labelSide || (a.value <= 0 ? 'left' : 'right');
              // Default y position: pick upper or lower half away from horizontal asymptote
              const hVal = hAsyms[0]?.value;
              const defaultY =
                a.labelAt !== undefined
                  ? a.labelAt
                  : hVal !== undefined && hVal > (yMin + yMax) / 2
                  ? yMin + (yMax - yMin) * 0.22
                  : yMax - (yMax - yMin) * 0.2;
              const sy = toSvgY(defaultY);
              return (
                <div
                  key={`al-${idx}`}
                  className={`absolute -translate-y-1/2 whitespace-nowrap text-[11px] sm:text-[12px] font-medium ${
                    side === 'left' ? '-translate-x-full pr-1.5' : 'pl-1.5'
                  }`}
                  style={{ left: toPctX(sx), top: toPctY(sy), color: a.color }}
                >
                  <MathFormula latex={a.label} />
                </div>
              );
            }
            if (a.type === 'horizontal' && a.value !== undefined) {
              const sy = toSvgY(a.value);
              const side = a.labelSide || (a.value >= 0 ? 'top' : 'bottom');
              const isFrac = a.label.includes('frac');
              const defaultX = a.labelAt !== undefined ? a.labelAt : xMax - (xMax - xMin) * 0.22;
              const sx = toSvgX(defaultX);
              return (
                <div
                  key={`al-${idx}`}
                  className={`absolute -translate-x-1/2 whitespace-nowrap text-[11px] sm:text-[12px] font-medium ${
                    side === 'top'
                      ? isFrac
                        ? '-translate-y-full -mt-1'
                        : '-translate-y-full -mt-1'
                      : 'mt-1'
                  }`}
                  style={{ left: toPctX(sx), top: toPctY(sy), color: a.color }}
                >
                  <MathFormula latex={a.label} />
                </div>
              );
            }
            if (a.type === 'oblique' && a.slope !== undefined) {
              const b = a.intercept || 0;
              const lx = a.labelAt !== undefined ? a.labelAt : xMax - (xMax - xMin) * 0.26;
              const ly = a.slope * lx + b;
              return (
                <div
                  key={`al-${idx}`}
                  className="absolute -translate-x-1/2 -translate-y-full -mt-1 whitespace-nowrap text-[11px] sm:text-[12px] font-medium"
                  style={{ left: toPctX(toSvgX(lx)), top: toPctY(toSvgY(ly)), color: a.color }}
                >
                  <MathFormula latex={a.label} />
                </div>
              );
            }
            return null;
          })}

          {/* Special Point Labels & Optional Point Axis Labels */}
          {(visual.points || []).map((pt, idx) => {
            const sx = toSvgX(pt.x);
            const sy = toSvgY(pt.y);
            const [ox, oy] = pt.labelOffset || (pt.isCenter ? [-10, 12] : [8, -10]);
            return (
              <React.Fragment key={`ptl-${idx}`}>
                {pt.label && (
                  <div
                    className="absolute -translate-x-1/2 -translate-y-1/2 whitespace-nowrap text-[12px] sm:text-[13px] font-medium"
                    style={{
                      left: toPctX(sx + ox),
                      top: toPctY(sy + oy),
                      color: pt.isCenter ? '#2563eb' : '#0f172a',
                    }}
                  >
                    <MathFormula latex={pt.label} />
                  </div>
                )}
                {pt.xLabel && (
                  <div
                    className="absolute -translate-x-1/2 -translate-y-1/2 whitespace-nowrap text-[11px] sm:text-[12px]"
                    style={{
                      left: toPctX(sx),
                      top: toPctY(clampedOriginY + (pt.y > 0 ? 15 : -15)),
                    }}
                  >
                    <MathFormula latex={pt.xLabel} />
                  </div>
                )}
                {pt.yLabel && (
                  <div
                    className={`absolute -translate-y-1/2 whitespace-nowrap text-[11px] sm:text-[12px] ${
                      pt.x >= 0 ? '-translate-x-full pr-1.5' : 'pl-1.5'
                    }`}
                    style={{
                      left: toPctX(clampedOriginX),
                      top: toPctY(sy),
                    }}
                  >
                    <MathFormula latex={pt.yLabel} />
                  </div>
                )}
              </React.Fragment>
            );
          })}

          {/* Auto Symmetry Center I label */}
          {autoCenter && (
            <div
              className="absolute -translate-x-1/2 -translate-y-1/2 text-[12px] sm:text-[13px] font-medium"
              style={{
                left: toPctX(toSvgX(autoCenter.x) - 10),
                top: toPctY(toSvgY(autoCenter.y) + 12),
                color: '#2563eb',
              }}
            >
              <MathFormula latex="I" />
            </div>
          )}
        </div>
      </div>

      {/* Textbook figure number or legend */}
      {visual.figureLabel && (
        <div className="mt-1 text-xs sm:text-sm font-medium text-slate-800">{visual.figureLabel}</div>
      )}
      {(visual.functions || []).some((f) => f.label) && (
        <div className="mt-1.5 flex flex-wrap items-center justify-center gap-4 text-xs sm:text-sm text-slate-700">
          {(visual.functions || []).map(
            (fn, idx) =>
              fn.label && (
                <span key={idx} className="inline-flex items-center gap-1.5 font-medium">
                  <span
                    className="w-4 h-0.5 inline-block rounded-full"
                    style={{ backgroundColor: fn.color || palette[idx % palette.length] }}
                  />
                  <MathFormula latex={fn.label} />
                </span>
              )
          )}
        </div>
      )}
    </div>
  );
}

/* ============================================================================
 * 2. SIGN TABLE (BẢNG XÉT DẤU CHUẨN SGK — KHUNG MỞ CHÂN TRỜI SÁNG TẠO)
 * ========================================================================== */
function SignTableView({ visual }: { visual: QuestionVisual }) {
  const xValues = visual.xValues || ['-\\infty', '0', '+\\infty'];
  const rawRows = visual.rows || [];
  const rows = rawRows.map((r) => {
    const rAny = r as unknown as Record<string, any>;
    const cells: string[] = Array.isArray(r.cells)
      ? r.cells
      : Array.isArray(rAny.values)
      ? ['', ...rAny.values, '']
      : [];
    return { label: r.label, cells };
  });
  const totalCols = xValues.length * 2 - 1;
  const hasXFraction = xValues.some((v) => v.includes('frac'));

  return (
    <div className="w-full overflow-x-auto bg-white py-2 px-3">
      <table className="w-full max-w-[660px] mx-auto border-collapse bg-white text-slate-950 text-sm sm:text-base">
        <thead>
          <tr className="border-b border-slate-900">
            <th
              className={`w-20 sm:w-24 px-3 border-r border-slate-900 text-center font-normal ${
                hasXFraction ? 'py-3' : 'py-2'
              }`}
            >
              <MathFormula latex="x" />
            </th>
            {Array.from({ length: totalCols }).map((_, colIdx) => {
              const isNode = colIdx % 2 === 0;
              const xVal = isNode ? xValues[colIdx / 2] : '';
              return (
                <th
                  key={colIdx}
                  className={`px-2 text-center font-normal ${hasXFraction ? 'py-3' : 'py-2'} ${
                    isNode ? 'min-w-[44px]' : 'min-w-[56px]'
                  }`}
                >
                  {xVal ? <MathFormula latex={xVal} /> : null}
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, rIdx) => (
            <tr key={rIdx} className={rIdx < rows.length - 1 ? 'border-b border-slate-900' : ''}>
              <td className="py-2.5 px-3 border-r border-slate-900 text-center font-normal">
                <MathFormula latex={row.label} />
              </td>
              {Array.from({ length: totalCols }).map((_, colIdx) => {
                const cell = (row.cells && row.cells[colIdx]) || '';
                if (cell === '||' || cell === 'double') {
                  return (
                    <td key={colIdx} className="p-0 text-center align-middle">
                      <div className="inline-flex gap-[3px] h-11 items-stretch">
                        <span className="w-[1.2px] bg-slate-950 block" />
                        <span className="w-[1.2px] bg-slate-950 block" />
                      </div>
                    </td>
                  );
                }
                if (cell === '|') {
                  return (
                    <td key={colIdx} className="p-0 text-center align-middle">
                      <span className="inline-block w-[1.2px] h-11 bg-slate-700" />
                    </td>
                  );
                }
                return (
                  <td key={colIdx} className="py-2.5 px-2 text-center font-normal text-slate-950">
                    {cell ? <MathFormula latex={cell} /> : null}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/* ============================================================================
 * 3. VARIATION TABLE (BẢNG BIẾN THIÊN CHUẨN SGK CHÂN TRỜI SÁNG TẠO)
 *    - Khung mở không viền ngoài (1 nét dọc + 2 nét ngang)
 *    - Vạch đôi || liền mạch xuyên suốt từ hàng y' xuống hết hàng y
 *    - Mũi tên TikZ stealth mảnh sắc nét, tỷ lệ 1:1 không bao giờ bị méo
 * ========================================================================== */
function VariationTableView({ visual }: { visual: QuestionVisual }) {
  const vAny = visual as unknown as Record<string, any>;
  const xValues = visual.xValues || ['-\\infty', '0', '+\\infty'];
  const totalCols = xValues.length * 2 - 1;
  const colCount = xValues.length;

  // Support both derivativeCells (length 2n-1) and legacy derivativeSigns (length 2n-3)
  const derivCells: string[] = useMemo(() => {
    if (Array.isArray(visual.derivativeCells) && visual.derivativeCells.length > 0) {
      return visual.derivativeCells;
    }
    if (Array.isArray(vAny.derivativeSigns)) {
      return ['', ...vAny.derivativeSigns, ''];
    }
    return [];
  }, [visual.derivativeCells, vAny.derivativeSigns]);

  // Support both variationNodes and legacy functionValues
  const nodes = useMemo(() => {
    if (Array.isArray(visual.variationNodes) && visual.variationNodes.length > 0) {
      return visual.variationNodes;
    }
    if (Array.isArray(vAny.functionValues)) {
      return vAny.functionValues.map((fv: any) => ({
        value: fv.text || fv.value || '',
        pos:
          fv.position === 'top'
            ? ('high' as const)
            : fv.position === 'bottom'
            ? ('low' as const)
            : ('mid' as const),
      }));
    }
    return [];
  }, [visual.variationNodes, vAny.functionValues]);

  // Fixed proportional SVG coordinate system for row y so arrowheads NEVER distort
  const SVG_W = 600;
  const SVG_H = 136;

  const hasXFraction = xValues.some((v) => v.includes('frac'));
  const hasYFraction = nodes.some(
    (n) =>
      (n.value || '').includes('frac') ||
      (n.leftValue || '').includes('frac') ||
      (n.rightValue || '').includes('frac')
  );

  // Vertical y-coordinates in SVG space (0..136)
  const posToY = (pos?: 'high' | 'mid' | 'low', valueStr?: string) => {
    const isFrac = (valueStr || '').includes('frac');
    if (pos === 'high') return isFrac ? 32 : 24;
    if (pos === 'low') return isFrac ? 104 : 112;
    return 68;
  };

  // X center in percent (0..100) and SVG units (0..600) for node i
  const nodeXPercent = (i: number) => {
    if (colCount <= 1) return 50;
    const padPct = hasYFraction ? 9 : 7.5;
    return padPct + ((100 - padPct * 2) * i) / (colCount - 1);
  };
  const nodeXSvg = (i: number) => (nodeXPercent(i) / 100) * SVG_W;

  // Estimate horizontal half-clearance around a KaTeX value so arrows never collide with text
  const estimateHalfWidth = (latex?: string): number => {
    if (!latex) return 14;
    if (latex.includes('frac')) return 24;
    if (latex.includes('infty')) return 24;
    if (latex.includes('sqrt')) return 26;
    const plainLen = latex.replace(/\\[a-zA-Z]+|[{}^_]/g, '').length;
    return Math.max(15, Math.min(34, plainLen * 6.5 + 8));
  };

  // Indices of asymptote columns (where || runs seamlessly through both y' and y)
  const asymptoteIndices = useMemo(() => {
    const set = new Set<number>();
    nodes.forEach((n, i) => {
      if (n.isAsymptote) set.add(i);
    });
    for (let i = 0; i < colCount; i++) {
      const cell = derivCells[i * 2];
      if (cell === '||' || cell === 'double') set.add(i);
    }
    return Array.from(set);
  }, [nodes, derivCells, colCount]);

  const uid = useMemo(() => Math.random().toString(36).slice(2, 8), []);
  const arrowMarkerId = `bbt-stealth-${uid}`;

  return (
    <div className="w-full overflow-x-auto bg-white py-2.5 px-3">
      <div className="w-full max-w-[660px] mx-auto bg-white text-slate-950 select-none">
        {/* ROW 1: x (Open frame — ONLY right border on header cell + bottom border on row) */}
        <div
          className="grid border-b border-slate-900"
          style={{ gridTemplateColumns: '64px 1fr' }}
        >
          <div
            className={`border-r border-slate-900 flex items-center justify-center text-sm sm:text-base ${
              hasXFraction ? 'min-h-[56px] py-2' : 'min-h-[38px] py-1.5'
            }`}
          >
            <MathFormula latex="x" />
          </div>
          <div className={`relative ${hasXFraction ? 'min-h-[56px]' : 'min-h-[38px]'}`}>
            {xValues.map((val, i) => (
              <div
                key={i}
                className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 text-sm sm:text-base whitespace-nowrap"
                style={{ left: `${nodeXPercent(i)}%` }}
              >
                <MathFormula latex={val} />
              </div>
            ))}
          </div>
        </div>

        {/* ROWS 2 & 3 WRAPPED TOGETHER so double asymptote bars || run CONTINUOUSLY without gap! */}
        <div className="grid" style={{ gridTemplateColumns: '64px 1fr' }}>
          {/* Left Header Column: y' and y */}
          <div className="border-r border-slate-900 flex flex-col">
            <div className="h-10 border-b border-slate-900 flex items-center justify-center text-sm sm:text-base">
              <MathFormula latex={visual.derivativeLabel || "y'"} />
            </div>
            <div className="flex-1 flex items-center justify-center text-sm sm:text-base">
              <MathFormula latex={visual.functionLabel || 'y'} />
            </div>
          </div>

          {/* Right Data Area: y' row + y row + seamless continuous double vertical bars */}
          <div className="relative flex flex-col">
            {/* Continuous Seamless Double Bars || spanning from top of y' to bottom of y */}
            {asymptoteIndices.map((idx) => (
              <div
                key={`dbl-${idx}`}
                className="absolute top-0 bottom-0 -translate-x-1/2 flex gap-[3px] z-10 pointer-events-none"
                style={{ left: `${nodeXPercent(idx)}%` }}
              >
                <span className="w-[1.2px] bg-slate-950 h-full block" />
                <span className="w-[1.2px] bg-slate-950 h-full block" />
              </div>
            ))}

            {/* Row 2: y' signs & zeros (all crisp textbook black) */}
            <div className="relative h-10 border-b border-slate-900">
              {Array.from({ length: totalCols }).map((_, cIdx) => {
                const cell = (derivCells[cIdx] || '').trim();
                if (!cell || cell === '||' || cell === 'double') return null;
                const pct =
                  cIdx % 2 === 0
                    ? nodeXPercent(cIdx / 2)
                    : (nodeXPercent(Math.floor(cIdx / 2)) + nodeXPercent(Math.ceil(cIdx / 2))) / 2;

                return (
                  <div
                    key={cIdx}
                    className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 text-sm sm:text-base text-slate-950"
                    style={{ left: `${pct}%` }}
                  >
                    <MathFormula latex={cell} />
                  </div>
                );
              })}
            </div>

            {/* Row 3: y variation arrows & values — exact 600:136 aspect ratio guarantees ZERO arrow distortion */}
            <div
              className="relative w-full"
              style={{ aspectRatio: `${SVG_W} / ${SVG_H}` }}
            >
              <svg
                viewBox={`0 0 ${SVG_W} ${SVG_H}`}
                className="absolute inset-0 w-full h-full pointer-events-none"
              >
                <defs>
                  {/* Crisp concave textbook stealth arrowhead */}
                  <marker
                    id={arrowMarkerId}
                    viewBox="0 0 10 10"
                    refX="8.5"
                    refY="5"
                    markerWidth="7"
                    markerHeight="7"
                    orient="auto"
                  >
                    <path d="M 0.5 1.2 L 9.5 5 L 0.5 8.8 L 2.8 5 Z" fill="#0f172a" />
                  </marker>
                </defs>

                {nodes.map((node, i) => {
                  if (i >= nodes.length - 1) return null;
                  const nextNode = nodes[i + 1];

                  const startVal = node.isAsymptote ? node.rightValue || '' : node.value;
                  const endVal = nextNode.isAsymptote ? nextNode.leftValue || '' : nextNode.value;

                  const startPos = node.isAsymptote ? node.rightPos || node.pos : node.pos;
                  const endPos = nextNode.isAsymptote ? nextNode.leftPos || nextNode.pos : nextNode.pos;

                  // Anchor points where the labels sit
                  const startAnchorX = node.isAsymptote
                    ? nodeXSvg(i) + 10 + estimateHalfWidth(startVal)
                    : nodeXSvg(i);
                  const endAnchorX = nextNode.isAsymptote
                    ? nodeXSvg(i + 1) - 10 - estimateHalfWidth(endVal)
                    : nodeXSvg(i + 1);

                  const startAnchorY = posToY(startPos, startVal);
                  const endAnchorY = posToY(endPos, endVal);

                  const dx = endAnchorX - startAnchorX;
                  const dy = endAnchorY - startAnchorY;
                  const dist = Math.hypot(dx, dy);
                  if (dist < 10) return null;

                  const ux = dx / dist;
                  const uy = dy / dist;

                  // Trim along the exact direction vector so arrow points straight between value centers
                  const startTrim = node.isAsymptote
                    ? estimateHalfWidth(startVal) * 0.85 + 6
                    : estimateHalfWidth(startVal) + 7;
                  const endTrim = nextNode.isAsymptote
                    ? estimateHalfWidth(endVal) * 0.85 + 8
                    : estimateHalfWidth(endVal) + 9;

                  const x1 = startAnchorX + ux * startTrim;
                  const y1 = startAnchorY + uy * startTrim;
                  const x2 = endAnchorX - ux * endTrim;
                  const y2 = endAnchorY - uy * endTrim;

                  if (x2 <= x1 + 8) return null;

                  return (
                    <line
                      key={`arr-${i}`}
                      x1={x1.toFixed(1)}
                      y1={y1.toFixed(1)}
                      x2={x2.toFixed(1)}
                      y2={y2.toFixed(1)}
                      stroke="#0f172a"
                      strokeWidth="1.35"
                      markerEnd={`url(#${arrowMarkerId})`}
                    />
                  );
                })}
              </svg>

              {/* KaTeX Values Layer */}
              {nodes.map((node, i) => {
                const pct = nodeXPercent(i);
                if (node.isAsymptote) {
                  const leftTopPct = (posToY(node.leftPos || 'high', node.leftValue) / SVG_H) * 100;
                  const rightTopPct = (posToY(node.rightPos || 'low', node.rightValue) / SVG_H) * 100;
                  return (
                    <React.Fragment key={i}>
                      {node.leftValue && (
                        <div
                          className="absolute -translate-y-1/2 -translate-x-full pr-2 text-xs sm:text-sm whitespace-nowrap"
                          style={{ left: `${pct}%`, top: `${leftTopPct}%` }}
                        >
                          <MathFormula latex={node.leftValue} />
                        </div>
                      )}
                      {node.rightValue && (
                        <div
                          className="absolute -translate-y-1/2 pl-2 text-xs sm:text-sm whitespace-nowrap"
                          style={{ left: `${pct}%`, top: `${rightTopPct}%` }}
                        >
                          <MathFormula latex={node.rightValue} />
                        </div>
                      )}
                    </React.Fragment>
                  );
                }

                const topPct = (posToY(node.pos, node.value) / SVG_H) * 100;
                return (
                  <div
                    key={i}
                    className="absolute -translate-x-1/2 -translate-y-1/2 text-xs sm:text-sm whitespace-nowrap"
                    style={{ left: `${pct}%`, top: `${topPct}%` }}
                  >
                    <MathFormula latex={node.value} />
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
 * 4. STATISTICS TABLE + OPTIONAL HISTOGRAM (BẢNG THỐNG KÊ CHUẨN SGK)
 * ========================================================================== */
function StatsTableView({ visual }: { visual: QuestionVisual }) {
  const headers = visual.headers || [];
  const tableRows = visual.tableRows || [];

  // Optional frequency bar chart
  const chartData = useMemo(() => {
    if (!visual.showBarChart || tableRows.length === 0) return null;
    // Detect horizontal vs vertical frequency table
    if (tableRows.length === 2 && headers.length >= 3) {
      // e.g. headers = ["Nhóm", "[10; 20)", "[20; 30)", ...], row 0 = Tần số
      const labels = headers.slice(1);
      const vals = tableRows[0].slice(1).map((v) => parseFloat(v.replace(/[^0-9.\-]/g, '')));
      if (vals.every((n) => Number.isFinite(n))) {
        return labels.map((label, i) => ({ label, value: vals[i] }));
      }
    }
    const lCol = visual.chartLabelCol ?? 0;
    const vCol = visual.chartValueCol ?? 1;
    const items = tableRows
      .map((r) => ({
        label: r[lCol] || '',
        value: parseFloat((r[vCol] || '').replace(/[^0-9.\-]/g, '')),
      }))
      .filter((d) => d.label && Number.isFinite(d.value));
    return items.length >= 2 ? items : null;
  }, [visual, headers, tableRows]);

  const maxVal = chartData ? Math.max(...chartData.map((d) => d.value), 1) : 1;

  return (
    <div className="w-full max-w-[720px] mx-auto space-y-3">
      <div className="overflow-x-auto">
        <table className="w-full border-collapse bg-white text-slate-900 border border-slate-700 text-xs sm:text-sm tabular-nums">
          {headers.length > 0 && (
            <thead>
              <tr className="bg-sky-50 border-b border-slate-700">
                {headers.map((h, i) => (
                  <th key={i} className="py-2.5 px-3 border-r last:border-r-0 border-slate-400 font-bold text-slate-900 text-center">
                    <RichMathText text={h} inline />
                  </th>
                ))}
              </tr>
            </thead>
          )}
          <tbody>
            {tableRows.map((row, ri) => (
              <tr key={ri} className="border-b last:border-b-0 border-slate-300 even:bg-slate-50/60">
                {row.map((cell, ci) => (
                  <td
                    key={ci}
                    className={`py-2 px-3 border-r last:border-r-0 border-slate-300 text-center ${
                      ci === 0 ? 'font-semibold bg-slate-50/70' : 'font-medium'
                    }`}
                  >
                    <RichMathText text={cell} inline />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {chartData && (
        <div className="bg-white rounded-xl border border-slate-200 p-3">
          <svg viewBox="0 0 520 155" className="w-full h-auto">
            <line x1="42" y1="125" x2="500" y2="125" stroke="#334155" strokeWidth="1.4" />
            <line x1="42" y1="125" x2="42" y2="16" stroke="#334155" strokeWidth="1.4" />
            {chartData.map((d, i) => {
              const slotW = (440) / chartData.length;
              const barW = Math.min(48, slotW * 0.65);
              const barH = (d.value / maxVal) * 92;
              const bx = 52 + i * slotW + (slotW - barW) / 2;
              const by = 125 - barH;
              return (
                <g key={i}>
                  <rect x={bx} y={by} width={barW} height={barH} rx="4" fill="#0284c7" opacity="0.85" />
                  <text x={bx + barW / 2} y={by - 5} textAnchor="middle" fontSize="11" fontWeight="700" fill="#0f172a">
                    {d.value}
                  </text>
                  <text x={bx + barW / 2} y={142} textAnchor="middle" fontSize="10.5" fill="#475569">
                    {d.label.replace(/\$/g, '')}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
      )}
    </div>
  );
}

/* ============================================================================
 * 5. PLANE GEOMETRY (HÌNH HỌC PHẲNG CHUẨN SGK)
 * ========================================================================== */
function PlaneGeometryView({ visual, compact }: { visual: QuestionVisual; compact?: boolean }) {
  const vertices = visual.vertices || [];
  const vMap = new Map(vertices.map((v) => [v.id, v]));
  const W = 460;
  const H = compact ? 250 : 290;
  const pad = 42;

  const xs = vertices.map((v) => v.x);
  const ys = vertices.map((v) => v.y);
  // Expand bounds if circles exist
  (visual.circles || []).forEach((c) => {
    const center = vMap.get(c.center);
    if (center) {
      xs.push(center.x - c.radius, center.x + c.radius);
      ys.push(center.y - c.radius, center.y + c.radius);
    }
  });

  const minX = xs.length ? Math.min(...xs) : 0;
  const maxX = xs.length ? Math.max(...xs) : 10;
  const minY = ys.length ? Math.min(...ys) : 0;
  const maxY = ys.length ? Math.max(...ys) : 10;

  const spanX = Math.max(maxX - minX, 1);
  const spanY = Math.max(maxY - minY, 1);
  const scale = Math.min((W - pad * 2) / spanX, (H - pad * 2) / spanY);
  const offsetX = (W - spanX * scale) / 2 - minX * scale;
  const offsetY = H - (H - spanY * scale) / 2 + minY * scale;

  const toX = (x: number) => offsetX + x * scale;
  const toY = (y: number) => offsetY - y * scale;

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className="w-full max-w-[480px] mx-auto h-auto bg-white rounded-xl border border-slate-200/90"
      role="img"
      aria-label={visual.title || 'Hình học phẳng'}
    >
      {/* Shaded Polygons */}
      {(visual.shadedPolygons || []).map((poly, idx) => {
        const pts = poly.vertices
          .map((id) => vMap.get(id))
          .filter(Boolean)
          .map((v) => `${toX(v!.x).toFixed(1)},${toY(v!.y).toFixed(1)}`)
          .join(' ');
        return (
          <polygon
            key={`poly-${idx}`}
            points={pts}
            fill={poly.color || 'rgba(14, 165, 233, 0.16)'}
            stroke="none"
          />
        );
      })}

      {/* Circles */}
      {(visual.circles || []).map((c, idx) => {
        const center = vMap.get(c.center);
        if (!center) return null;
        return (
          <circle
            key={`cir-${idx}`}
            cx={toX(center.x)}
            cy={toY(center.y)}
            r={c.radius * scale}
            fill="none"
            stroke={c.color || '#0369a1'}
            strokeWidth="2"
            strokeDasharray={c.dashed ? '6 4' : undefined}
          />
        );
      })}

      {/* Right Angle Squares */}
      {(visual.rightAngles || []).map((ra, idx) => {
        const v = vMap.get(ra.vertex);
        const p1 = vMap.get(ra.p1);
        const p2 = vMap.get(ra.p2);
        if (!v || !p1 || !p2) return null;
        const vx = toX(v.x);
        const vy = toY(v.y);
        const u1x = toX(p1.x) - vx;
        const u1y = toY(p1.y) - vy;
        const u2x = toX(p2.x) - vx;
        const u2y = toY(p2.y) - vy;
        const l1 = Math.hypot(u1x, u1y) || 1;
        const l2 = Math.hypot(u2x, u2y) || 1;
        const s = 12;
        const a1x = vx + (u1x / l1) * s;
        const a1y = vy + (u1y / l1) * s;
        const a2x = vx + (u2x / l2) * s;
        const a2y = vy + (u2y / l2) * s;
        const cornerX = a1x + (u2x / l2) * s;
        const cornerY = a1y + (u2y / l2) * s;
        return (
          <polyline
            key={`ra-${idx}`}
            points={`${a1x},${a1y} ${cornerX},${cornerY} ${a2x},${a2y}`}
            fill="none"
            stroke="#0f172a"
            strokeWidth="1.4"
          />
        );
      })}

      {/* Segments */}
      {(visual.segments || []).map((seg, idx) => {
        const a = vMap.get(seg.from);
        const b = vMap.get(seg.to);
        if (!a || !b) return null;
        const x1 = toX(a.x);
        const y1 = toY(a.y);
        const x2 = toX(b.x);
        const y2 = toY(b.y);
        const mx = (x1 + x2) / 2;
        const my = (y1 + y2) / 2;

        return (
          <g key={`seg-${idx}`}>
            <line
              x1={x1}
              y1={y1}
              x2={x2}
              y2={y2}
              stroke={seg.color || '#0f172a'}
              strokeWidth={seg.dashed ? '1.6' : '2.1'}
              strokeDasharray={seg.dashed ? '6 4' : undefined}
            />
            {seg.label && (
              <text
                x={mx + 6}
                y={my - 6}
                fontSize="12.5"
                fontStyle="italic"
                fontFamily="serif"
                fontWeight="700"
                fill="#0369a1"
              >
                {seg.label.replace(/\$/g, '')}
              </text>
            )}
          </g>
        );
      })}

      {/* Vertices & Labels */}
      {vertices.map((v) => {
        const sx = toX(v.x);
        const sy = toY(v.y);
        const [ox, oy] = v.labelOffset || [8, -8];
        return (
          <g key={v.id}>
            <circle cx={sx} cy={sy} r="3.2" fill="#0f172a" />
            <text
              x={sx + ox}
              y={sy + oy}
              fontSize="14"
              fontStyle="italic"
              fontFamily="serif"
              fontWeight="700"
              fill="#0f172a"
            >
              {v.label || v.id}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

/* ============================================================================
 * 6. SOLID GEOMETRY (HÌNH HỌC KHÔNG GIAN 3D CHUẨN SGK — NÉT LIỀN / NÉT ĐỨT)
 * ========================================================================== */
function getSolidPreset(preset?: QuestionVisual['preset']): {
  vertices: SolidGeometryVertex3D[];
  solidEdges: Array<[string, string]>;
  dashedEdges: Array<[string, string]>;
  heightMarker?: { foot: string; top: string; baseEdgePoint?: string };
} {
  switch (preset) {
    case 'tetrahedron_SABC':
      return {
        vertices: [
          { id: 'A', x: -1.8, y: 0, z: 0, labelOffset: [-16, 6] },
          { id: 'B', x: 0.2, y: -1.6, z: 0, labelOffset: [-4, 18] },
          { id: 'C', x: 2.0, y: 0.4, z: 0, labelOffset: [10, 6] },
          { id: 'S', x: -0.3, y: -0.2, z: 2.9, labelOffset: [0, -10] },
        ],
        solidEdges: [
          ['S', 'A'], ['S', 'B'], ['S', 'C'],
          ['A', 'B'], ['B', 'C'],
        ],
        dashedEdges: [['A', 'C']],
      };
    case 'prism_ABCA1B1C1':
      return {
        vertices: [
          { id: 'A', x: -1.7, y: 0.2, z: 0, labelOffset: [-16, 6] },
          { id: 'B', x: 0.1, y: -1.4, z: 0, labelOffset: [-4, 18] },
          { id: 'C', x: 1.9, y: 0.2, z: 0, labelOffset: [10, 6] },
          { id: 'A1', x: -1.7, y: 0.2, z: 2.5, label: "A'", labelOffset: [-18, -4] },
          { id: 'B1', x: 0.1, y: -1.4, z: 2.5, label: "B'", labelOffset: [-4, -10] },
          { id: 'C1', x: 1.9, y: 0.2, z: 2.5, label: "C'", labelOffset: [10, -4] },
        ],
        solidEdges: [
          ['A', 'B'], ['B', 'C'],
          ['A1', 'B1'], ['B1', 'C1'], ['A1', 'C1'],
          ['A', 'A1'], ['B', 'B1'], ['C', 'C1'],
        ],
        dashedEdges: [['A', 'C']],
      };
    case 'cube':
      return {
        vertices: [
          { id: 'A', x: -1.2, y: 1.2, z: 0, labelOffset: [-16, 4] },
          { id: 'B', x: 1.2, y: 1.2, z: 0, labelOffset: [10, 4] },
          { id: 'C', x: 1.2, y: -1.2, z: 0, labelOffset: [10, 14] },
          { id: 'D', x: -1.2, y: -1.2, z: 0, labelOffset: [-16, 14] },
          { id: 'A1', x: -1.2, y: 1.2, z: 2.2, label: "A'", labelOffset: [-18, -6] },
          { id: 'B1', x: 1.2, y: 1.2, z: 2.2, label: "B'", labelOffset: [10, -6] },
          { id: 'C1', x: 1.2, y: -1.2, z: 2.2, label: "C'", labelOffset: [10, -4] },
          { id: 'D1', x: -1.2, y: -1.2, z: 2.2, label: "D'", labelOffset: [-18, -4] },
        ],
        solidEdges: [
          ['D', 'C'], ['C', 'B'],
          ['A1', 'B1'], ['B1', 'C1'], ['C1', 'D1'], ['D1', 'A1'],
          ['D', 'D1'], ['C', 'C1'], ['B', 'B1'],
        ],
        dashedEdges: [['A', 'D'], ['A', 'B'], ['A', 'A1']],
      };
    case 'pyramid_SABCD':
    default:
      return {
        vertices: [
          { id: 'A', x: -1.4, y: 1.1, z: 0, labelOffset: [-16, 4] },
          { id: 'B', x: 1.5, y: 1.1, z: 0, labelOffset: [10, 4] },
          { id: 'C', x: 1.5, y: -1.3, z: 0, labelOffset: [10, 14] },
          { id: 'D', x: -1.4, y: -1.3, z: 0, labelOffset: [-16, 14] },
          { id: 'S', x: -1.4, y: 1.1, z: 2.8, labelOffset: [-4, -10] },
        ],
        solidEdges: [
          ['S', 'D'], ['S', 'C'], ['S', 'B'],
          ['D', 'C'], ['C', 'B'],
        ],
        dashedEdges: [['S', 'A'], ['A', 'D'], ['A', 'B']],
        heightMarker: { foot: 'A', top: 'S', baseEdgePoint: 'B' },
      };
  }
}

function SolidGeometryView({ visual, compact }: { visual: QuestionVisual; compact?: boolean }) {
  const W = 440;
  const H = compact ? 250 : 290;

  // Special curved solids: Cylinder, Cone, Sphere (drawn with authentic textbook ellipses)
  if (visual.preset === 'cylinder' || visual.preset === 'cone' || visual.preset === 'sphere') {
    const dims = visual.dimensionLabels || {};
    return (
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="w-full max-w-[460px] mx-auto h-auto bg-white rounded-xl border border-slate-200/90"
        role="img"
        aria-label={visual.title || 'Hình học không gian'}
      >
        {visual.preset === 'cylinder' && (
          <g>
            {/* Shaded body */}
            <path d="M 140 70 L 140 215 A 80 24 0 0 0 300 215 L 300 70 Z" fill="rgba(14,165,233,0.10)" />
            {/* Top ellipse */}
            <ellipse cx="220" cy="70" rx="80" ry="24" fill="rgba(14,165,233,0.12)" stroke="#0f172a" strokeWidth="2" />
            {/* Side edges */}
            <line x1="140" y1="70" x2="140" y2="215" stroke="#0f172a" strokeWidth="2" />
            <line x1="300" y1="70" x2="300" y2="215" stroke="#0f172a" strokeWidth="2" />
            {/* Bottom front solid arc & back dashed arc */}
            <path d="M 140 215 A 80 24 0 0 0 300 215" fill="none" stroke="#0f172a" strokeWidth="2" />
            <path d="M 140 215 A 80 24 0 0 1 300 215" fill="none" stroke="#475569" strokeWidth="1.6" strokeDasharray="6 4" />
            {/* Axis O-O' & radius */}
            <line x1="220" y1="70" x2="220" y2="215" stroke="#0369a1" strokeWidth="1.6" strokeDasharray="5 4" />
            <line x1="220" y1="215" x2="300" y2="215" stroke="#dc2626" strokeWidth="1.6" strokeDasharray="5 4" />
            <polyline points="220,203 232,203 232,215" fill="none" stroke="#0f172a" strokeWidth="1.3" />
            <circle cx="220" cy="70" r="3" fill="#0f172a" />
            <circle cx="220" cy="215" r="3" fill="#0f172a" />
            <text x="206" y="66" fontSize="14" fontStyle="italic" fontFamily="serif" fontWeight="700">O&apos;</text>
            <text x="206" y="232" fontSize="14" fontStyle="italic" fontFamily="serif" fontWeight="700">O</text>
            <text x="228" y="148" fontSize="14" fontStyle="italic" fontFamily="serif" fontWeight="700" fill="#0369a1">{dims.h || 'h'}</text>
            <text x="256" y="209" fontSize="14" fontStyle="italic" fontFamily="serif" fontWeight="700" fill="#dc2626">{dims.r || 'R'}</text>
          </g>
        )}

        {visual.preset === 'cone' && (
          <g>
            <path d="M 220 42 L 130 218 A 90 26 0 0 0 310 218 Z" fill="rgba(14,165,233,0.10)" />
            <line x1="220" y1="42" x2="130" y2="218" stroke="#0f172a" strokeWidth="2.1" />
            <line x1="220" y1="42" x2="310" y2="218" stroke="#0f172a" strokeWidth="2.1" />
            <path d="M 130 218 A 90 26 0 0 0 310 218" fill="none" stroke="#0f172a" strokeWidth="2.1" />
            <path d="M 130 218 A 90 26 0 0 1 310 218" fill="none" stroke="#475569" strokeWidth="1.6" strokeDasharray="6 4" />
            <line x1="220" y1="42" x2="220" y2="218" stroke="#0369a1" strokeWidth="1.6" strokeDasharray="5 4" />
            <line x1="220" y1="218" x2="310" y2="218" stroke="#dc2626" strokeWidth="1.6" strokeDasharray="5 4" />
            <polyline points="220,206 232,206 232,218" fill="none" stroke="#0f172a" strokeWidth="1.3" />
            <circle cx="220" cy="42" r="3.2" fill="#0f172a" />
            <circle cx="220" cy="218" r="3.2" fill="#0f172a" />
            <text x="216" y="32" fontSize="14" fontStyle="italic" fontFamily="serif" fontWeight="700">S</text>
            <text x="206" y="236" fontSize="14" fontStyle="italic" fontFamily="serif" fontWeight="700">O</text>
            <text x="228" y="142" fontSize="14" fontStyle="italic" fontFamily="serif" fontWeight="700" fill="#0369a1">{dims.h || 'h'}</text>
            <text x="262" y="212" fontSize="14" fontStyle="italic" fontFamily="serif" fontWeight="700" fill="#dc2626">{dims.r || 'r'}</text>
            <text x="275" y="128" fontSize="14" fontStyle="italic" fontFamily="serif" fontWeight="700" fill="#0f172a">{dims.l || 'l'}</text>
          </g>
        )}

        {visual.preset === 'sphere' && (
          <g>
            <defs>
              <radialGradient id="sphere-grad" cx="35%" cy="30%" r="65%">
                <stop offset="0%" stopColor="#e0f2fe" stopOpacity="0.85" />
                <stop offset="100%" stopColor="#0284c7" stopOpacity="0.18" />
              </radialGradient>
            </defs>
            <circle cx="220" cy="145" r="98" fill="url(#sphere-grad)" stroke="#0f172a" strokeWidth="2.1" />
            <path d="M 122 145 A 98 30 0 0 0 318 145" fill="none" stroke="#0f172a" strokeWidth="1.8" />
            <path d="M 122 145 A 98 30 0 0 1 318 145" fill="none" stroke="#475569" strokeWidth="1.5" strokeDasharray="6 4" />
            <line x1="220" y1="145" x2="304" y2="95" stroke="#dc2626" strokeWidth="1.8" />
            <circle cx="220" cy="145" r="3.5" fill="#0f172a" />
            <text x="205" y="162" fontSize="15" fontStyle="italic" fontFamily="serif" fontWeight="700">I</text>
            <text x="262" y="114" fontSize="15" fontStyle="italic" fontFamily="serif" fontWeight="700" fill="#dc2626">{dims.r || 'R'}</text>
          </g>
        )}
      </svg>
    );
  }

  // Polyhedra (Custom 3D vertices OR built-in textbook presets)
  const fallbackPreset = getSolidPreset(visual.preset);
  const vertices = visual.vertices3D && visual.vertices3D.length > 0 ? visual.vertices3D : fallbackPreset.vertices;
  const solidEdges = visual.solidEdges && visual.solidEdges.length > 0 ? visual.solidEdges : fallbackPreset.solidEdges;
  const dashedEdges = visual.dashedEdges && visual.dashedEdges.length > 0 ? visual.dashedEdges : fallbackPreset.dashedEdges;
  const heightMarker = visual.heightMarker || fallbackPreset.heightMarker;

  // Textbook cabinet oblique projection: (x, y, z) -> (px, py)
  const project = (v: SolidGeometryVertex3D) => ({
    px: v.x + 0.48 * v.y,
    py: v.z + 0.34 * v.y,
  });

  const projected = vertices.map((v) => ({ v, ...project(v) }));
  const pMap = new Map(projected.map((p) => [p.v.id, p]));

  const pxs = projected.map((p) => p.px);
  const pys = projected.map((p) => p.py);
  const minX = Math.min(...pxs);
  const maxX = Math.max(...pxs);
  const minY = Math.min(...pys);
  const maxY = Math.max(...pys);

  const pad = 42;
  const spanX = Math.max(maxX - minX, 1);
  const spanY = Math.max(maxY - minY, 1);
  const scale = Math.min((W - pad * 2) / spanX, (H - pad * 2) / spanY);
  const offsetX = (W - spanX * scale) / 2 - minX * scale;
  const offsetY = H - (H - spanY * scale) / 2 + minY * scale;

  const toX = (px: number) => offsetX + px * scale;
  const toY = (py: number) => offsetY - py * scale;

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className="w-full max-w-[460px] mx-auto h-auto bg-white rounded-xl border border-slate-200/90"
      role="img"
      aria-label={visual.title || 'Hình học không gian'}
    >
      {/* Shaded faces / cross sections */}
      {(visual.shadedFaces || []).map((face, idx) => {
        const pts = face.vertices
          .map((id) => pMap.get(id))
          .filter(Boolean)
          .map((p) => `${toX(p!.px).toFixed(1)},${toY(p!.py).toFixed(1)}`)
          .join(' ');
        return (
          <polygon
            key={`face-${idx}`}
            points={pts}
            fill={face.color || 'rgba(14, 165, 233, 0.16)'}
            stroke="none"
          />
        );
      })}

      {/* Dashed hidden edges */}
      {dashedEdges.map(([id1, id2], idx) => {
        const a = pMap.get(id1);
        const b = pMap.get(id2);
        if (!a || !b) return null;
        return (
          <line
            key={`de-${idx}`}
            x1={toX(a.px)}
            y1={toY(a.py)}
            x2={toX(b.px)}
            y2={toY(b.py)}
            stroke="#475569"
            strokeWidth="1.6"
            strokeDasharray="6 4"
          />
        );
      })}

      {/* Solid visible edges */}
      {solidEdges.map(([id1, id2], idx) => {
        const a = pMap.get(id1);
        const b = pMap.get(id2);
        if (!a || !b) return null;
        return (
          <line
            key={`se-${idx}`}
            x1={toX(a.px)}
            y1={toY(a.py)}
            x2={toX(b.px)}
            y2={toY(b.py)}
            stroke="#0f172a"
            strokeWidth="2.1"
            strokeLinecap="round"
          />
        );
      })}

      {/* Right-angle marker at foot of height */}
      {heightMarker && (() => {
        const foot = pMap.get(heightMarker.foot);
        const top = pMap.get(heightMarker.top);
        const edgePt = heightMarker.baseEdgePoint ? pMap.get(heightMarker.baseEdgePoint) : null;
        if (!foot || !top || !edgePt) return null;
        const fx = toX(foot.px);
        const fy = toY(foot.py);
        const u1x = toX(top.px) - fx;
        const u1y = toY(top.py) - fy;
        const u2x = toX(edgePt.px) - fx;
        const u2y = toY(edgePt.py) - fy;
        const l1 = Math.hypot(u1x, u1y) || 1;
        const l2 = Math.hypot(u2x, u2y) || 1;
        const s = 11;
        const p1x = fx + (u1x / l1) * s;
        const p1y = fy + (u1y / l1) * s;
        const p2x = fx + (u2x / l2) * s;
        const p2y = fy + (u2y / l2) * s;
        return (
          <polyline
            points={`${p1x},${p1y} ${p1x + (u2x / l2) * s},${p1y + (u2y / l2) * s} ${p2x},${p2y}`}
            fill="none"
            stroke="#0369a1"
            strokeWidth="1.4"
          />
        );
      })()}

      {/* Edge labels */}
      {(visual.edgeLabels || []).map((el, idx) => {
        const a = pMap.get(el.from);
        const b = pMap.get(el.to);
        if (!a || !b) return null;
        const mx = (toX(a.px) + toX(b.px)) / 2;
        const my = (toY(a.py) + toY(b.py)) / 2;
        return (
          <text
            key={`el-${idx}`}
            x={mx + 6}
            y={my - 5}
            fontSize="13"
            fontStyle="italic"
            fontFamily="serif"
            fontWeight="700"
            fill="#0369a1"
          >
            {el.label.replace(/\$/g, '')}
          </text>
        );
      })}

      {/* Vertices & textbook italic labels */}
      {projected.map(({ v, px, py }) => {
        const sx = toX(px);
        const sy = toY(py);
        const [ox, oy] = v.labelOffset || [8, -6];
        return (
          <g key={v.id}>
            <circle cx={sx} cy={sy} r="3" fill="#0f172a" />
            <text
              x={sx + ox}
              y={sy + oy}
              fontSize="14.5"
              fontStyle="italic"
              fontFamily="serif"
              fontWeight="700"
              fill="#0f172a"
            >
              {v.label || v.id}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

/* ============================================================================
 * 7. PLANE REGION (HÌNH PHẲNG GIỚI HẠN BỞI CÁC ĐƯỜNG — DIỆN TÍCH TÍCH PHÂN)
 * ========================================================================== */
function PlaneRegionView({ visual, compact }: { visual: QuestionVisual; compact?: boolean }) {
  const W = 520;
  const H = compact ? 260 : 300;
  const pad = { top: 28, right: 34, bottom: 32, left: 38 };
  const [a, b] = visual.interval || [0, 3];
  const [xMin, xMax] = visual.xRange || [Math.min(-1, a - 1), Math.max(b + 1, 4)];
  const [yMin, yMax] = visual.yRange || [-1, 5];
  const upperExpr = visual.upperExpr || '-x^2 + 4*x';
  const lowerExpr = visual.lowerExpr || '0';

  const toSvgX = (x: number) => pad.left + ((x - xMin) / (xMax - xMin)) * (W - pad.left - pad.right);
  const toSvgY = (y: number) => H - pad.bottom - ((y - yMin) / (yMax - yMin)) * (H - pad.top - pad.bottom);

  const originX = Math.max(pad.left, Math.min(W - pad.right, toSvgX(0)));
  const originY = Math.max(pad.top, Math.min(H - pad.bottom, toSvgY(0)));

  const upperPaths = buildCurvePaths(upperExpr, xMin, xMax, yMin, yMax, toSvgX, toSvgY);
  const lowerPaths = lowerExpr !== '0' ? buildCurvePaths(lowerExpr, xMin, xMax, yMin, yMax, toSvgX, toSvgY) : [];

  // Build shaded polygon between upperExpr and lowerExpr on [a, b]
  const regionPath = useMemo(() => {
    const steps = 120;
    const topPts: string[] = [];
    const botPts: string[] = [];
    for (let i = 0; i <= steps; i++) {
      const x = a + ((b - a) * i) / steps;
      const yu = evaluateMathExpr(upperExpr, x);
      const yl = evaluateMathExpr(lowerExpr, x);
      if (Number.isFinite(yu) && Number.isFinite(yl)) {
        topPts.push(`${toSvgX(x).toFixed(1)},${toSvgY(yu).toFixed(1)}`);
        botPts.unshift(`${toSvgX(x).toFixed(1)},${toSvgY(yl).toFixed(1)}`);
      }
    }
    if (topPts.length < 2) return '';
    return `M ${topPts.join(' L ')} L ${botPts.join(' L ')} Z`;
  }, [a, b, upperExpr, lowerExpr, xMin, xMax, yMin, yMax]);

  const hatchId = useMemo(() => `hatch-${Math.random().toString(36).slice(2, 8)}`, []);
  const clipId = useMemo(() => `region-clip-${Math.random().toString(36).slice(2, 8)}`, []);

  const yaUpper = evaluateMathExpr(upperExpr, a);
  const ybUpper = evaluateMathExpr(upperExpr, b);

  return (
    <div className="flex flex-col items-center">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full max-w-[540px] h-auto bg-white rounded-xl border border-slate-200/90">
        <defs>
          <pattern id={hatchId} width="8" height="8" patternTransform="rotate(45 0 0)" patternUnits="userSpaceOnUse">
            <rect width="8" height="8" fill="rgba(14, 165, 233, 0.16)" />
            <line x1="0" y1="0" x2="0" y2="8" stroke="rgba(2, 132, 199, 0.35)" strokeWidth="1.5" />
          </pattern>
          <clipPath id={clipId}>
            <rect x={pad.left} y={pad.top} width={W - pad.left - pad.right} height={H - pad.top - pad.bottom} />
          </clipPath>
          <marker id="reg-arrow" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="6" markerHeight="6" orient="auto">
            <path d="M 0 1.5 L 9 5 L 0 8.5 z" fill="#1e293b" />
          </marker>
        </defs>

        {/* Axes */}
        <line x1={pad.left - 8} y1={originY} x2={W - pad.right + 14} y2={originY} stroke="#1e293b" strokeWidth="1.6" markerEnd="url(#reg-arrow)" />
        <line x1={originX} y1={H - pad.bottom + 8} x2={originX} y2={pad.top - 14} stroke="#1e293b" strokeWidth="1.6" markerEnd="url(#reg-arrow)" />
        <text x={W - pad.right + 16} y={originY + 4} fontSize="14" fontStyle="italic" fontFamily="serif" fontWeight="700">x</text>
        <text x={originX + 8} y={pad.top - 8} fontSize="14" fontStyle="italic" fontFamily="serif" fontWeight="700">y</text>
        <text x={originX - 14} y={originY + 15} fontSize="13" fontStyle="italic" fontFamily="serif" fontWeight="700">O</text>

        {/* Shaded Plane Region & Curves */}
        <g clipPath={`url(#${clipId})`}>
          {regionPath && <path d={regionPath} fill={`url(#${hatchId})`} stroke="none" />}
          {upperPaths.map((d, i) => (
            <path key={`u-${i}`} d={d} fill="none" stroke="#0369a1" strokeWidth="2.4" />
          ))}
          {lowerPaths.map((d, i) => (
            <path key={`l-${i}`} d={d} fill="none" stroke="#dc2626" strokeWidth="2.2" />
          ))}
          {/* Vertical boundary dashed lines x=a and x=b */}
          {Number.isFinite(yaUpper) && (
            <line x1={toSvgX(a)} y1={originY} x2={toSvgX(a)} y2={toSvgY(yaUpper)} stroke="#0f172a" strokeWidth="1.4" strokeDasharray="5 3" />
          )}
          {Number.isFinite(ybUpper) && (
            <line x1={toSvgX(b)} y1={originY} x2={toSvgX(b)} y2={toSvgY(ybUpper)} stroke="#0f172a" strokeWidth="1.4" strokeDasharray="5 3" />
          )}
        </g>

        {/* Boundary labels a, b */}
        <text x={toSvgX(a)} y={originY + 17} textAnchor="middle" fontSize="13" fontStyle="italic" fontFamily="serif" fontWeight="700" fill="#0f172a">
          {visual.intervalLabels?.[0] || a}
        </text>
        <text x={toSvgX(b)} y={originY + 17} textAnchor="middle" fontSize="13" fontStyle="italic" fontFamily="serif" fontWeight="700" fill="#0f172a">
          {visual.intervalLabels?.[1] || b}
        </text>
        {/* S label in center of shaded region */}
        <text
          x={toSvgX((a + b) / 2)}
          y={toSvgY((evaluateMathExpr(upperExpr, (a + b) / 2) + evaluateMathExpr(lowerExpr, (a + b) / 2)) / 2) + 5}
          textAnchor="middle"
          fontSize="16"
          fontStyle="italic"
          fontFamily="serif"
          fontWeight="800"
          fill="#0369a1"
        >
          (H)
        </text>
      </svg>

      <div className="mt-2 flex flex-wrap items-center justify-center gap-4 text-xs sm:text-sm text-slate-700">
        {visual.upperLabel && (
          <span className="inline-flex items-center gap-1.5">
            <span className="w-4 h-0.5 bg-sky-700 inline-block" />
            <MathFormula latex={visual.upperLabel} />
          </span>
        )}
        {visual.lowerLabel && (
          <span className="inline-flex items-center gap-1.5">
            <span className="w-4 h-0.5 bg-rose-600 inline-block" />
            <MathFormula latex={visual.lowerLabel} />
          </span>
        )}
        {visual.areaFormula && <MathFormula latex={visual.areaFormula} className="font-semibold text-sky-900" />}
      </div>
    </div>
  );
}

/* ============================================================================
 * 8. SOLID VOLUME WITH CROSS-SECTION S(x) (THỂ TÍCH VẬT THỂ — THIẾT DIỆN S(x))
 * ========================================================================== */
function SolidVolumeView({ visual, compact }: { visual: QuestionVisual; compact?: boolean }) {
  const W = 520;
  const H = compact ? 250 : 285;
  const [aLabel, bLabel] = visual.intervalLabels || ['a', 'b'];

  return (
    <div className="flex flex-col items-center">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full max-w-[540px] h-auto bg-white rounded-xl border border-slate-200/90">
        <defs>
          <linearGradient id="solid-vol-fill" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#bae6fd" stopOpacity="0.4" />
            <stop offset="50%" stopColor="#38bdf8" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#0284c7" stopOpacity="0.35" />
          </linearGradient>
          <marker id="vol-arrow" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="6" markerHeight="6" orient="auto">
            <path d="M 0 1.5 L 9 5 L 0 8.5 z" fill="#1e293b" />
          </marker>
        </defs>

        {/* Ox Axis */}
        <line x1="36" y1="215" x2="485" y2="215" stroke="#1e293b" strokeWidth="1.7" markerEnd="url(#vol-arrow)" />
        <text x="490" y="219" fontSize="14" fontStyle="italic" fontFamily="serif" fontWeight="700">x</text>

        {/* Outer 3D organic solid body silhouette between a=125 and b=395 */}
        <path
          d="M 125 110 C 175 45, 315 35, 395 88 C 420 105, 420 160, 395 178 C 315 202, 185 198, 125 162 C 102 148, 102 126, 125 110 Z"
          fill="url(#solid-vol-fill)"
          stroke="#0369a1"
          strokeWidth="2.1"
        />

        {/* Boundary planes x = a and x = b */}
        <line x1="110" y1="215" x2="110" y2="95" stroke="#64748b" strokeWidth="1.3" strokeDasharray="5 4" />
        <line x1="410" y1="215" x2="410" y2="85" stroke="#64748b" strokeWidth="1.3" strokeDasharray="5 4" />
        <circle cx="110" cy="215" r="3" fill="#0f172a" />
        <circle cx="410" cy="215" r="3" fill="#0f172a" />
        <text x="110" y="236" textAnchor="middle" fontSize="14" fontStyle="italic" fontFamily="serif" fontWeight="700">{aLabel}</text>
        <text x="410" y="236" textAnchor="middle" fontSize="14" fontStyle="italic" fontFamily="serif" fontWeight="700">{bLabel}</text>

        {/* Cutting Plane perpendicular to Ox at x = 265 */}
        <polygon
          points="240,42 308,22 308,192 240,212"
          fill="rgba(244, 63, 94, 0.08)"
          stroke="#e11d48"
          strokeWidth="1.4"
          strokeDasharray="5 3"
        />

        {/* Highlighted Cross-Section S(x) inside cutting plane */}
        {visual.crossSectionShape === 'square' ? (
          <polygon points="252,78 296,65 296,155 252,168" fill="rgba(244, 63, 94, 0.32)" stroke="#be123c" strokeWidth="2.1" />
        ) : visual.crossSectionShape === 'triangle' ? (
          <polygon points="274,60 248,166 300,152" fill="rgba(244, 63, 94, 0.32)" stroke="#be123c" strokeWidth="2.1" />
        ) : (
          <ellipse cx="274" cy="118" rx="22" ry="52" fill="rgba(244, 63, 94, 0.32)" stroke="#be123c" strokeWidth="2.1" />
        )}

        {/* Perpendicular marker at x on Ox */}
        <line x1="274" y1="215" x2="274" y2="170" stroke="#be123c" strokeWidth="1.4" strokeDasharray="4 3" />
        <circle cx="274" cy="215" r="3.5" fill="#be123c" />
        <text x="274" y="236" textAnchor="middle" fontSize="14" fontStyle="italic" fontFamily="serif" fontWeight="700" fill="#be123c">x</text>
        <text x="274" y="122" textAnchor="middle" fontSize="14" fontStyle="italic" fontFamily="serif" fontWeight="800" fill="#881337">S(x)</text>
      </svg>

      <div className="mt-2 flex flex-wrap items-center justify-center gap-4 text-xs sm:text-sm text-slate-700">
        {visual.crossSectionLabel && <MathFormula latex={visual.crossSectionLabel} className="text-rose-700 font-semibold" />}
        <MathFormula latex={visual.volumeFormula || 'V = \\int_a^b S(x)\\,dx'} className="text-sky-900 font-semibold" />
      </div>
    </div>
  );
}

/* ============================================================================
 * 9. VOLUME OF REVOLUTION (THỂ TÍCH VẬT THỂ TRÒN XOAY QUANH Ox)
 * ========================================================================== */
function RevolutionVolumeView({ visual, compact }: { visual: QuestionVisual; compact?: boolean }) {
  const W = 520;
  const H = compact ? 260 : 300;
  const pad = { top: 26, right: 40, bottom: 26, left: 42 };
  const [a, b] = visual.interval || [0, 4];
  const profileExpr = visual.profileExpr || 'sqrt(x)';
  const [xMin, xMax] = visual.xRange || [Math.min(-0.8, a - 0.8), b + 1.2];

  // Sample max |f(x)| to size symmetric yRange cleanly
  const maxR = useMemo(() => {
    let m = 1;
    for (let i = 0; i <= 80; i++) {
      const x = a + ((b - a) * i) / 80;
      const val = Math.abs(evaluateMathExpr(profileExpr, x));
      if (Number.isFinite(val) && val > m && val < 20) m = val;
    }
    return m * 1.3;
  }, [a, b, profileExpr]);

  const yMin = -maxR;
  const yMax = maxR;

  const toSvgX = (x: number) => pad.left + ((x - xMin) / (xMax - xMin)) * (W - pad.left - pad.right);
  const toSvgY = (y: number) => H - pad.bottom - ((y - yMin) / (yMax - yMin)) * (H - pad.top - pad.bottom);

  const originX = Math.max(pad.left, Math.min(W - pad.right, toSvgX(0)));
  const originY = toSvgY(0);

  const { topCurve, botCurve, bodyFillPath } = useMemo(() => {
    const steps = 100;
    const tPts: string[] = [];
    const bPts: string[] = [];
    for (let i = 0; i <= steps; i++) {
      const x = a + ((b - a) * i) / steps;
      const r = Math.abs(evaluateMathExpr(profileExpr, x));
      if (Number.isFinite(r)) {
        tPts.push(`${toSvgX(x).toFixed(1)},${toSvgY(r).toFixed(1)}`);
        bPts.unshift(`${toSvgX(x).toFixed(1)},${toSvgY(-r).toFixed(1)}`);
      }
    }
    const topStr = tPts.length >= 2 ? `M ${tPts.join(' L ')}` : '';
    const botStr = bPts.length >= 2 ? `M ${bPts.slice().reverse().join(' L ')}` : '';
    const fillStr = tPts.length >= 2 ? `M ${tPts.join(' L ')} L ${bPts.join(' L ')} Z` : '';
    return { topCurve: topStr, botCurve: botStr, bodyFillPath: fillStr };
  }, [a, b, profileExpr, xMin, xMax, yMin, yMax]);

  const sliceXs = [a, a + (b - a) * 0.55, b];

  return (
    <div className="flex flex-col items-center">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full max-w-[540px] h-auto bg-white rounded-xl border border-slate-200/90">
        <defs>
          <linearGradient id="rev-grad" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#0284c7" stopOpacity="0.28" />
            <stop offset="45%" stopColor="#e0f2fe" stopOpacity="0.55" />
            <stop offset="100%" stopColor="#0369a1" stopOpacity="0.34" />
          </linearGradient>
          <marker id="rev-arrow" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="6" markerHeight="6" orient="auto">
            <path d="M 0 1.5 L 9 5 L 0 8.5 z" fill="#1e293b" />
          </marker>
        </defs>

        {/* Coordinate Axes */}
        <line x1={pad.left - 8} y1={originY} x2={W - pad.right + 16} y2={originY} stroke="#1e293b" strokeWidth="1.6" markerEnd="url(#rev-arrow)" />
        <line x1={originX} y1={H - pad.bottom + 8} x2={originX} y2={pad.top - 12} stroke="#1e293b" strokeWidth="1.6" markerEnd="url(#rev-arrow)" />
        <text x={W - pad.right + 18} y={originY + 4} fontSize="14" fontStyle="italic" fontFamily="serif" fontWeight="700">x</text>
        <text x={originX + 8} y={pad.top - 6} fontSize="14" fontStyle="italic" fontFamily="serif" fontWeight="700">y</text>
        <text x={originX - 14} y={originY + 15} fontSize="13" fontStyle="italic" fontFamily="serif" fontWeight="700">O</text>

        {/* Shaded 3D Revolution Volume */}
        {bodyFillPath && <path d={bodyFillPath} fill="url(#rev-grad)" stroke="none" />}

        {/* Elliptical cross-sections at x = a, mid, and x = b */}
        {sliceXs.map((sxVal, idx) => {
          const rVal = Math.abs(evaluateMathExpr(profileExpr, sxVal));
          if (!Number.isFinite(rVal) || rVal < 0.03) return null;
          const cx = toSvgX(sxVal);
          const ry = Math.abs(originY - toSvgY(rVal));
          const rx = Math.max(8, Math.min(24, ry * 0.28));
          const isMid = idx === 1;
          return (
            <g key={idx}>
              {/* Back half dashed */}
              <path
                d={`M ${cx} ${originY - ry} A ${rx} ${ry} 0 0 0 ${cx} ${originY + ry}`}
                fill="none"
                stroke={isMid ? '#e11d48' : '#475569'}
                strokeWidth={isMid ? '1.5' : '1.4'}
                strokeDasharray="5 3"
              />
              {/* Front half solid */}
              <path
                d={`M ${cx} ${originY - ry} A ${rx} ${ry} 0 0 1 ${cx} ${originY + ry}`}
                fill={isMid ? 'rgba(244,63,94,0.14)' : 'none'}
                stroke={isMid ? '#be123c' : '#0369a1'}
                strokeWidth={isMid ? '2' : '1.9'}
              />
            </g>
          );
        })}

        {/* Upper generating profile y = f(x) and lower reflected profile */}
        {topCurve && <path d={topCurve} fill="none" stroke="#0369a1" strokeWidth="2.5" />}
        {botCurve && <path d={botCurve} fill="none" stroke="#0369a1" strokeWidth="1.9" strokeOpacity="0.8" />}

        {/* Circular rotation cue around Ox axis */}
        <path
          d={`M ${W - pad.right - 10} ${originY - 18} C ${W - pad.right + 4} ${originY - 14}, ${W - pad.right + 4} ${originY + 14}, ${W - pad.right - 10} ${originY + 18}`}
          fill="none"
          stroke="#d97706"
          strokeWidth="1.8"
          markerEnd="url(#rev-arrow)"
        />

        {/* Labels for a and b */}
        <text x={toSvgX(a)} y={originY + 18} textAnchor="middle" fontSize="13" fontStyle="italic" fontFamily="serif" fontWeight="700">
          {visual.intervalLabels?.[0] || a}
        </text>
        <text x={toSvgX(b)} y={originY + 18} textAnchor="middle" fontSize="13" fontStyle="italic" fontFamily="serif" fontWeight="700">
          {visual.intervalLabels?.[1] || b}
        </text>
      </svg>

      <div className="mt-2 flex flex-wrap items-center justify-center gap-4 text-xs sm:text-sm text-slate-700">
        {visual.profileLabel && (
          <span className="inline-flex items-center gap-1.5">
            <span className="w-4 h-0.5 bg-sky-700 inline-block" />
            <MathFormula latex={visual.profileLabel} />
          </span>
        )}
        <MathFormula
          latex={visual.volumeFormula || 'V = \\pi \\int_a^b [f(x)]^2\\,dx'}
          className="text-sky-900 font-semibold"
        />
      </div>
    </div>
  );
}

/* ============================================================================
 * MASTER VISUAL DISPATCHER
 * ========================================================================== */
export default function MathVisualRenderer({ visual, compact = false }: MathVisualRendererProps) {
  const content = (() => {
    switch (visual.type) {
      case 'graph':
        return <GraphView visual={visual} compact={compact} />;
      case 'sign_table':
        return <SignTableView visual={visual} />;
      case 'variation_table':
        return <VariationTableView visual={visual} />;
      case 'stats_table':
        return <StatsTableView visual={visual} />;
      case 'plane_geometry':
        return <PlaneGeometryView visual={visual} compact={compact} />;
      case 'solid_geometry':
        return <SolidGeometryView visual={visual} compact={compact} />;
      case 'plane_region':
        return <PlaneRegionView visual={visual} compact={compact} />;
      case 'solid_volume':
        return <SolidVolumeView visual={visual} compact={compact} />;
      case 'revolution_volume':
        return <RevolutionVolumeView visual={visual} compact={compact} />;
      default:
        return null;
    }
  })();

  if (!content) return null;

  return (
    <figure
      className={`w-full ${
        compact ? 'my-2 p-2.5' : 'my-3 p-3.5 sm:p-4'
      } flex flex-col items-center bg-white rounded-2xl border border-slate-200/80 shadow-2xs`}
    >
      {visual.title && (
        <div className="mb-2 text-xs sm:text-sm font-bold text-slate-700 text-center">
          <RichMathText text={visual.title} inline />
        </div>
      )}
      <div className="w-full">{content}</div>
      {visual.caption && (
        <figcaption className="mt-2 text-xs sm:text-sm text-slate-600 text-center italic">
          <RichMathText text={visual.caption} inline />
        </figcaption>
      )}
    </figure>
  );
}
