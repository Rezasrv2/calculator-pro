import { useEffect, useRef } from 'react';
import katex from 'katex';

interface KatexFormulaProps {
  latex: string;
  displayMode?: boolean;
  className?: string;
}

export function KatexFormula({ latex, displayMode = false, className = '' }: KatexFormulaProps) {
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (!ref.current) return;
    try {
      katex.render(latex, ref.current, {
        displayMode,
        throwOnError: false,
        strict: false,
      });
    } catch {
      ref.current.textContent = latex;
    }
  }, [latex, displayMode]);

  return <span ref={ref} dir="ltr" className={`inline-block max-w-full overflow-x-auto ${className}`} />;
}
