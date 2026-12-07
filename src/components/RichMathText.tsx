import React, { useMemo } from 'react';
import katex from 'katex';
import 'katex/dist/katex.min.css';
import 'katex/contrib/mhchem';

interface RichMathTextProps {
  text: string;
  className?: string;
  inline?: boolean;
}

type Segment =
  | { type: 'text'; value: string }
  | { type: 'inline-math'; value: string }
  | { type: 'display-math'; value: string };

/**
 * Splits a string containing LaTeX math ($...$, $$...$$, \(...\), \[...\], or bare \ce{...})
 * into typed segments without ever executing raw user HTML.
 */
function tokenizeMathText(input: string): Segment[] {
  if (!input) return [];

  const segments: Segment[] = [];
  // Matches $$...$$, \[...\], $...$, \(...\), or bare \ce{...}
  const regex =
    /(\$\$[\s\S]+?\$\$|\\\[[\s\S]+?\\\]|\\\([\s\S]+?\\\)|\$(?!\s)([^$\n]+?)(?<!\s)\$|\\ce\{[^{}]*(?:\{[^{}]*\}[^{}]*)*\})/g;

  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(input)) !== null) {
    if (match.index > lastIndex) {
      segments.push({ type: 'text', value: input.slice(lastIndex, match.index) });
    }

    const token = match[0];
    if (token.startsWith('$$') && token.endsWith('$$')) {
      segments.push({ type: 'display-math', value: token.slice(2, -2).trim() });
    } else if (token.startsWith('\\[') && token.endsWith('\\]')) {
      segments.push({ type: 'display-math', value: token.slice(2, -2).trim() });
    } else if (token.startsWith('\\(') && token.endsWith('\\)')) {
      segments.push({ type: 'inline-math', value: token.slice(2, -2).trim() });
    } else if (token.startsWith('$') && token.endsWith('$')) {
      segments.push({ type: 'inline-math', value: token.slice(1, -1).trim() });
    } else if (token.startsWith('\\ce{')) {
      segments.push({ type: 'inline-math', value: token });
    }

    lastIndex = regex.lastIndex;
  }

  if (lastIndex < input.length) {
    segments.push({ type: 'text', value: input.slice(lastIndex) });
  }

  return segments;
}

/**
 * Safely renders plain prose while upgrading common textbook chemical formulas
 * (e.g., H2SO4, CO2, Ca(OH)2) and simple exponents (e.g., cm^3, m/s^2, 10^-3)
 * without touching Vietnamese words or class names like 10A1, 11A2.
 */
function renderPlainWithLightStem(text: string, keyPrefix: string): React.ReactNode[] {
  // Match common chemistry formulas (must start with known multi-part formula pattern) or simple ^ exponents
  const pattern =
    /(\b(?:H2O|CO2|SO2|SO3|NO2|NH3|NH4|CH4|C2H4|C2H2|C6H6|C6H12O6|C12H22O11|H2SO4|H3PO4|HNO3|H2CO3|H2S|Na2CO3|NaHCO3|CaCO3|Ca\(OH\)2|Ba\(OH\)2|Fe\(OH\)3|Al\(OH\)3|Cu\(OH\)2|Fe2O3|Fe3O4|Al2O3|CuSO4|FeCl2|FeCl3|AgNO3|BaCl2|KMnO4|K2Cr2O7|O2|O3|N2|H2|Cl2|Br2|I2|CH3COOH|C2H5OH)\b|\b(?:cm|dm|mm|km|m|s|10|x|y|a|b|R)\^(?:-?\d+|\{-?\d+\}))/g;

  const nodes: React.ReactNode[] = [];
  let lastIdx = 0;
  let m: RegExpExecArray | null;
  let idx = 0;

  while ((m = pattern.exec(text)) !== null) {
    if (m.index > lastIdx) {
      nodes.push(text.slice(lastIdx, m.index));
    }

    const matched = m[0];
    if (matched.includes('^')) {
      const [base, rawExp] = matched.split('^');
      const cleanExp = rawExp.replace(/^\{|\}$/g, '');
      nodes.push(
        <span key={`${keyPrefix}-p-${idx++}`} className="whitespace-nowrap">
          {base}
          <sup className="text-[0.72em] leading-none">{cleanExp}</sup>
        </span>
      );
    } else {
      // Chemical formula: render digits as crisp subscripts
      const parts = matched.split(/(\d+)/);
      nodes.push(
        <span key={`${keyPrefix}-c-${idx++}`} className="whitespace-nowrap font-normal tracking-normal">
          {parts.map((p, pi) =>
            /^\d+$/.test(p) ? (
              <sub key={pi} className="text-[0.72em] leading-none">
                {p}
              </sub>
            ) : (
              <React.Fragment key={pi}>{p}</React.Fragment>
            )
          )}
        </span>
      );
    }

    lastIdx = pattern.lastIndex;
  }

  if (lastIdx < text.length) {
    nodes.push(text.slice(lastIdx));
  }

  return nodes;
}

function renderKatexHtml(latex: string, displayMode: boolean): string {
  try {
    return katex.renderToString(latex, {
      displayMode,
      throwOnError: false,
      strict: false,
      trust: false,
      macros: {
        '\\R': '\\mathbb{R}',
        '\\N': '\\mathbb{N}',
        '\\Z': '\\mathbb{Z}',
        '\\Q': '\\mathbb{Q}',
        '\\C': '\\mathbb{C}',
      },
    });
  } catch {
    return latex;
  }
}

/**
 * Pure KaTeX span helper for diagram labels, table headers, and axis annotations.
 */
export function MathFormula({
  latex,
  displayMode = false,
  className = '',
}: {
  latex: string;
  displayMode?: boolean;
  className?: string;
}) {
  const html = useMemo(() => {
    const clean = latex.replace(/^\$\$|\$\$$/g, '').replace(/^\$|\$$/g, '').trim();
    return renderKatexHtml(clean, displayMode);
  }, [latex, displayMode]);

  return (
    <span
      className={`inline-block align-middle ${className}`}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}

/**
 * Textbook-standard STEM rich text component supporting Math (LaTeX), Physics,
 * Chemistry (mhchem), and Biology notations cleanly.
 */
export default function RichMathText({
  text,
  className = '',
  inline = false,
}: RichMathTextProps) {
  const segments = useMemo(() => tokenizeMathText(text || ''), [text]);

  const Wrapper = inline ? 'span' : 'div';

  return (
    <Wrapper className={`stem-rich-text ${className}`}>
      {segments.map((seg, i) => {
        if (seg.type === 'text') {
          return (
            <React.Fragment key={i}>
              {renderPlainWithLightStem(seg.value, `t-${i}`)}
            </React.Fragment>
          );
        }

        const isDisplay = seg.type === 'display-math' && !inline;
        const html = renderKatexHtml(seg.value, isDisplay);

        if (isDisplay) {
          return (
            <span
              key={i}
              className="block my-2 overflow-x-auto text-center"
              dangerouslySetInnerHTML={{ __html: html }}
            />
          );
        }

        return (
          <span
            key={i}
            className="inline-block align-middle mx-0.5"
            dangerouslySetInnerHTML={{ __html: html }}
          />
        );
      })}
    </Wrapper>
  );
}
