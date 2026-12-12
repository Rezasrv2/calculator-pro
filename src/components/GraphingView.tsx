import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Download,
  Plus,
  RotateCcw,
  Trash2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { AppSettings, GraphFunctionItem } from '../types/calculator';
import { getTranslation } from '../i18n/translations';
import {
  compile3DFunctionForGraph,
  compileFunctionForGraph,
} from '../utils/mathEngine';
import {
  analyzeGraphFunction,
  findCurveIntersections,
} from '../utils/mathSolver';
import { KatexFormula } from './KatexFormula';

const COLORS = ['#3B82F6', '#10B981', '#F59E0B', '#EC4899', '#8B5CF6'];

export function GraphingView({
  settings,
  allow3D = true,
}: {
  settings: AppSettings;
  allow3D?: boolean;
}) {
  const t = getTranslation(settings.language);
  const [graphMode, setGraphMode] = useState<'2d' | '3d'>('2d');

  useEffect(() => {
    if (!allow3D && graphMode === '3d') {
      setGraphMode('2d');
    }
  }, [allow3D, graphMode]);

  // 2D State — clean empty start
  const [functions, setFunctions] = useState<GraphFunctionItem[]>([]);
  const [newExpr, setNewExpr] = useState('');
  const [xRange, setXRange] = useState<[number, number]>([-6, 6]);
  const [yRange, setYRange] = useState<[number, number]>([-4, 8]);
  const [hoverPt, setHoverPt] = useState<{ x: number; y: number } | null>(null);
  const canvas2dRef = useRef<HTMLCanvasElement>(null);
  const isDraggingRef = useRef(false);
  const dragStartRef = useRef<{ x: number; y: number; xr: [number, number]; yr: [number, number] } | null>(null);

  // 3D State — clean empty start
  const [expr3D, setExpr3D] = useState('');
  const [yaw, setYaw] = useState(0.65);
  const [pitch, setPitch] = useState(0.55);
  const canvas3dRef = useRef<HTMLCanvasElement>(null);
  const drag3dRef = useRef<{ x: number; y: number; yaw: number; pitch: number } | null>(null);

  const activeFn = functions.find((f) => f.visible) ?? functions[0];

  const analysis = useMemo(() => {
    if (!activeFn) return null;
    return analyzeGraphFunction(activeFn.expression, xRange[0], xRange[1]);
  }, [activeFn, xRange]);

  const intersections = useMemo(() => {
    const visibleFns = functions.filter((f) => f.visible);
    if (visibleFns.length < 2) return [];
    return findCurveIntersections(
      visibleFns[0].expression,
      visibleFns[1].expression,
      xRange[0],
      xRange[1]
    );
  }, [functions, xRange]);

  // Draw 2D Canvas
  useEffect(() => {
    if (graphMode !== '2d') return;
    const canvas = canvas2dRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const width = canvas.clientWidth || 640;
    const height = canvas.clientHeight || 420;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const isDark = settings.theme === 'dark';
    ctx.fillStyle = isDark ? '#060C1C' : '#F8FAFC';
    ctx.fillRect(0, 0, width, height);

    const [xMin, xMax] = xRange;
    const [yMin, yMax] = yRange;
    const toPxX = (x: number) => ((x - xMin) / (xMax - xMin)) * width;
    const toPxY = (y: number) => height - ((y - yMin) / (yMax - yMin)) * height;

    // Grid spacing
    const spanX = xMax - xMin;
    const rawStep = spanX / 10;
    const mag = Math.pow(10, Math.floor(Math.log10(rawStep)));
    const step =
      rawStep / mag < 1.5
        ? mag
        : rawStep / mag < 3.5
          ? 2 * mag
          : rawStep / mag < 7.5
            ? 5 * mag
            : 10 * mag;

    ctx.lineWidth = 1;
    ctx.direction = 'ltr';
    ctx.strokeStyle = isDark ? 'rgba(59, 130, 246, 0.14)' : 'rgba(15, 23, 42, 0.08)';
    ctx.font = '11px "JetBrains Mono", monospace';
    ctx.fillStyle = isDark ? '#94A3B8' : '#475569';

    const startX = Math.ceil(xMin / step) * step;
    for (let x = startX; x <= xMax; x += step) {
      const px = toPxX(x);
      ctx.beginPath();
      ctx.moveTo(px, 0);
      ctx.lineTo(px, height);
      ctx.stroke();
      if (Math.abs(x) > 1e-9) {
        const axisY = Math.min(Math.max(toPxY(0) + 14, 14), height - 6);
        ctx.fillText(String(Number(x.toFixed(2))), px + 3, axisY);
      }
    }

    const startY = Math.ceil(yMin / step) * step;
    for (let y = startY; y <= yMax; y += step) {
      const py = toPxY(y);
      ctx.beginPath();
      ctx.moveTo(0, py);
      ctx.lineTo(width, py);
      ctx.stroke();
      if (Math.abs(y) > 1e-9) {
        const axisX = Math.min(Math.max(toPxX(0) + 6, 6), width - 36);
        ctx.fillText(String(Number(y.toFixed(2))), axisX, py - 4);
      }
    }

    // Main Axes
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = isDark ? 'rgba(226, 232, 240, 0.65)' : 'rgba(15, 23, 42, 0.55)';
    if (xMin <= 0 && xMax >= 0) {
      const ox = toPxX(0);
      ctx.beginPath();
      ctx.moveTo(ox, 0);
      ctx.lineTo(ox, height);
      ctx.stroke();
    }
    if (yMin <= 0 && yMax >= 0) {
      const oy = toPxY(0);
      ctx.beginPath();
      ctx.moveTo(0, oy);
      ctx.lineTo(width, oy);
      ctx.stroke();
    }

    // Plot Functions
    for (const fnItem of functions) {
      if (!fnItem.visible) continue;
      const compiled = compileFunctionForGraph(fnItem.expression);
      if (!compiled) continue;

      ctx.save();
      ctx.strokeStyle = fnItem.color;
      ctx.lineWidth = 2.5;
      if (isDark) {
        ctx.shadowColor = fnItem.color;
        ctx.shadowBlur = 10;
      }
      ctx.beginPath();
      let penDown = false;
      const samples = width * 2;
      let prevPy = 0;

      for (let i = 0; i <= samples; i++) {
        const x = xMin + (i / samples) * (xMax - xMin);
        const y = compiled(x);
        if (!Number.isFinite(y) || Math.abs(y) > 1e5) {
          penDown = false;
          continue;
        }
        const px = toPxX(x);
        const py = toPxY(y);
        if (!penDown || Math.abs(py - prevPy) > height * 0.8) {
          ctx.moveTo(px, py);
          penDown = true;
        } else {
          ctx.lineTo(px, py);
        }
        prevPy = py;
      }
      ctx.stroke();
      ctx.restore();
    }

    // Draw Extrema & Roots markers for active function
    if (analysis) {
      for (const ext of analysis.extrema) {
        const px = toPxX(ext.x);
        const py = toPxY(ext.y);
        ctx.fillStyle = '#FFFFFF';
        ctx.strokeStyle = '#3B82F6';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(px, py, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      for (const r of analysis.roots) {
        const px = toPxX(r);
        const py = toPxY(0);
        ctx.fillStyle = '#10B981';
        ctx.beginPath();
        ctx.arc(px, py, 4.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Intersections
    for (const pt of intersections) {
      const px = toPxX(pt.x);
      const py = toPxY(pt.y);
      ctx.fillStyle = '#F59E0B';
      ctx.beginPath();
      ctx.arc(px, py, 5.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Crosshair hover
    if (hoverPt) {
      const px = toPxX(hoverPt.x);
      const py = toPxY(hoverPt.y);
      ctx.strokeStyle = isDark ? 'rgba(255,255,255,0.3)' : 'rgba(15,23,42,0.25)';
      ctx.setLineDash([4, 4]);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(px, 0);
      ctx.lineTo(px, height);
      ctx.moveTo(0, py);
      ctx.lineTo(width, py);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }, [analysis, functions, graphMode, hoverPt, intersections, settings.theme, xRange, yRange]);

  // Draw 3D Surface Canvas
  useEffect(() => {
    if (graphMode !== '3d') return;
    const canvas = canvas3dRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const width = canvas.clientWidth || 640;
    const height = canvas.clientHeight || 420;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const isDark = settings.theme === 'dark';
    ctx.fillStyle = isDark ? '#060C1C' : '#F8FAFC';
    ctx.fillRect(0, 0, width, height);

    const f3 = expr3D.trim() ? compile3DFunctionForGraph(expr3D) : null;
    if (!f3) {
      ctx.fillStyle = isDark ? '#94A3B8' : '#64748B';
      ctx.font = '14px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('z = f(x, y)', width / 2, height / 2);
      return;
    }

    const N = 26;
    const min = -4;
    const max = 4;
    const scale = Math.min(width, height) * 0.085;
    const cosY = Math.cos(yaw);
    const sinY = Math.sin(yaw);
    const cosP = Math.cos(pitch);
    const sinP = Math.sin(pitch);

    const project = (x: number, y: number, z: number) => {
      const x1 = x * cosY - y * sinY;
      const y1 = x * sinY + y * cosY;
      const z2 = z * cosP - y1 * sinP;
      const y2 = z * sinP + y1 * cosP;
      const depth = 12 + y2;
      const persp = depth > 1 ? 12 / depth : 1;
      return {
        px: width / 2 + x1 * scale * persp,
        py: height / 2 - z2 * scale * persp,
        depth: y2,
        z,
      };
    };

    const grid: Array<Array<{ px: number; py: number; depth: number; z: number }>> = [];
    for (let i = 0; i <= N; i++) {
      const row = [];
      const x = min + (i / N) * (max - min);
      for (let j = 0; j <= N; j++) {
        const y = min + (j / N) * (max - min);
        const z = f3(x, y);
        row.push(project(x, y, Number.isFinite(z) ? Math.max(-5, Math.min(5, z)) : 0));
      }
      grid.push(row);
    }

    const quads: Array<{
      pts: Array<{ px: number; py: number }>;
      depth: number;
      avgZ: number;
    }> = [];

    for (let i = 0; i < N; i++) {
      for (let j = 0; j < N; j++) {
        const p1 = grid[i][j];
        const p2 = grid[i + 1][j];
        const p3 = grid[i + 1][j + 1];
        const p4 = grid[i][j + 1];
        quads.push({
          pts: [p1, p2, p3, p4],
          depth: (p1.depth + p2.depth + p3.depth + p4.depth) / 4,
          avgZ: (p1.z + p2.z + p3.z + p4.z) / 4,
        });
      }
    }

    quads.sort((a, b) => b.depth - a.depth);
    for (const q of quads) {
      const norm = Math.max(0, Math.min(1, (q.avgZ + 2.5) / 5));
      const hue = Math.round(220 - norm * 160);
      ctx.fillStyle = `hsla(${hue}, 82%, ${isDark ? 48 : 54}%, 0.78)`;
      ctx.strokeStyle = isDark ? 'rgba(255,255,255,0.16)' : 'rgba(15,23,42,0.16)';
      ctx.lineWidth = 0.7;
      ctx.beginPath();
      ctx.moveTo(q.pts[0].px, q.pts[0].py);
      ctx.lineTo(q.pts[1].px, q.pts[1].py);
      ctx.lineTo(q.pts[2].px, q.pts[2].py);
      ctx.lineTo(q.pts[3].px, q.pts[3].py);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  }, [expr3D, graphMode, pitch, settings.theme, yaw]);

  const zoom = (factor: number) => {
    const cx = (xRange[0] + xRange[1]) / 2;
    const cy = (yRange[0] + yRange[1]) / 2;
    const halfX = ((xRange[1] - xRange[0]) / 2) * factor;
    const halfY = ((yRange[1] - yRange[0]) / 2) * factor;
    setXRange([cx - halfX, cx + halfX]);
    setYRange([cy - halfY, cy + halfY]);
  };

  const handleExportPng = () => {
    const canvas = graphMode === '2d' ? canvas2dRef.current : canvas3dRef.current;
    if (!canvas) return;
    const link = document.createElement('a');
    link.download = `graph-${graphMode}-${Date.now()}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  };

  return (
    <div className="flex flex-col gap-4">
      {/* Header Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex p-1 rounded-xl bg-slate-200/80 dark:bg-slate-900 border border-slate-300 dark:border-slate-800">
          <button
            type="button"
            onClick={() => setGraphMode('2d')}
            className={`px-4 py-1.5 rounded-lg text-sm font-medium transition-colors ${
              graphMode === '2d'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            {t.graph2D}
          </button>
          {allow3D && (
            <button
              type="button"
              onClick={() => setGraphMode('3d')}
              className={`px-4 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                graphMode === '3d'
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {t.graph3D}
            </button>
          )}
        </div>

        <div className="flex items-center gap-2">
          {graphMode === '2d' && (
            <>
              <button
                type="button"
                onClick={() => zoom(0.75)}
                aria-label={t.zoomIn}
                className="p-2 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:border-blue-500/50"
              >
                <ZoomIn className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => zoom(1.33)}
                aria-label={t.zoomOut}
                className="p-2 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:border-blue-500/50"
              >
                <ZoomOut className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setXRange([-6, 6]);
                  setYRange([-4, 8]);
                }}
                aria-label={t.resetView}
                className="p-2 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:border-blue-500/50"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            </>
          )}
          <button
            type="button"
            onClick={handleExportPng}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium text-white transition-colors"
            style={{ backgroundColor: 'var(--calc-accent)' }}
          >
            <Download className="w-4 h-4" />
            <span>{t.exportPng}</span>
          </button>
        </div>
      </div>

      {graphMode === '2d' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Canvas Column */}
          <div className="lg:col-span-8 flex flex-col gap-3">
            {activeFn && (
              <div className="px-4 py-3 rounded-2xl bg-white dark:bg-[#0A1226] border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4" dir="ltr">
                <KatexFormula latex={`y = ${activeFn.expression.replace(/\*/g, ' \\cdot ')}`} className="text-lg text-slate-900 dark:text-white" />
                {hoverPt && (
                  <span className="text-xs font-mono tabular-nums text-blue-600 dark:text-blue-400">
                    ({hoverPt.x.toFixed(2)}, {hoverPt.y.toFixed(2)})
                  </span>
                )}
              </div>
            )}

            <div className="relative rounded-3xl overflow-hidden border border-slate-200 dark:border-slate-800 shadow-lg">
              <canvas
                ref={canvas2dRef}
                data-testid="graph-2d-canvas"
                className="w-full h-[360px] sm:h-[440px] block cursor-crosshair touch-none"
                onMouseDown={(e) => {
                  isDraggingRef.current = true;
                  dragStartRef.current = { x: e.clientX, y: e.clientY, xr: xRange, yr: yRange };
                }}
                onMouseMove={(e) => {
                  const canvas = canvas2dRef.current;
                  if (!canvas) return;
                  const rect = canvas.getBoundingClientRect();
                  const nx = (e.clientX - rect.left) / rect.width;
                  const ny = 1 - (e.clientY - rect.top) / rect.height;
                  setHoverPt({
                    x: xRange[0] + nx * (xRange[1] - xRange[0]),
                    y: yRange[0] + ny * (yRange[1] - yRange[0]),
                  });

                  if (isDraggingRef.current && dragStartRef.current) {
                    const dx = (e.clientX - dragStartRef.current.x) / rect.width;
                    const dy = (e.clientY - dragStartRef.current.y) / rect.height;
                    const spanX = dragStartRef.current.xr[1] - dragStartRef.current.xr[0];
                    const spanY = dragStartRef.current.yr[1] - dragStartRef.current.yr[0];
                    setXRange([dragStartRef.current.xr[0] - dx * spanX, dragStartRef.current.xr[1] - dx * spanX]);
                    setYRange([dragStartRef.current.yr[0] + dy * spanY, dragStartRef.current.yr[1] + dy * spanY]);
                  }
                }}
                onMouseUp={() => {
                  isDraggingRef.current = false;
                  dragStartRef.current = null;
                }}
                onMouseLeave={() => {
                  isDraggingRef.current = false;
                  setHoverPt(null);
                }}
                onWheel={(e) => {
                  e.preventDefault();
                  zoom(e.deltaY > 0 ? 1.12 : 0.88);
                }}
              />
            </div>
          </div>

          {/* Functions & Analysis Column */}
          <div className="lg:col-span-4 flex flex-col gap-4">
            {/* Function List */}
            <div className="rounded-3xl bg-white dark:bg-[#0A1226] border border-slate-200 dark:border-slate-800 p-4 space-y-3">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                {t.navGraphing}
              </h3>

              <div className="space-y-2" dir="ltr">
                {functions.map((fn) => (
                  <div
                    key={fn.id}
                    className="flex items-center gap-2 p-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800"
                  >
                    <input
                      type="checkbox"
                      checked={fn.visible}
                      aria-label={`Toggle ${fn.expression}`}
                      onChange={() =>
                        setFunctions((prev) =>
                          prev.map((p) => (p.id === fn.id ? { ...p, visible: !p.visible } : p))
                        )
                      }
                      className="rounded"
                    />
                    <span
                      className="w-3 h-3 rounded-full shrink-0"
                      style={{ backgroundColor: fn.color }}
                    />
                    <input
                      type="text"
                      value={fn.expression}
                      aria-label="Function expression"
                      onChange={(e) =>
                        setFunctions((prev) =>
                          prev.map((p) => (p.id === fn.id ? { ...p, expression: e.target.value } : p))
                        )
                      }
                      className="flex-1 min-w-0 bg-transparent font-mono text-sm text-slate-900 dark:text-white focus:outline-none"
                    />
                    <button
                      type="button"
                      aria-label={`Remove ${fn.expression}`}
                      onClick={() =>
                        setFunctions((prev) => prev.filter((p) => p.id !== fn.id))
                      }
                      className="p-1 text-slate-400 hover:text-rose-500"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
                {functions.length === 0 && (
                  <p className="text-xs text-slate-500 dark:text-slate-400 py-1">
                    y = f(x) — e.g. x^2 + 2*x + 1, sin(x)
                  </p>
                )}
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!newExpr.trim()) return;
                  setFunctions((prev) => [
                    ...prev,
                    {
                      id: `fn-${Date.now()}`,
                      expression: newExpr.trim(),
                      color: COLORS[prev.length % COLORS.length],
                      visible: true,
                    },
                  ]);
                  setNewExpr('');
                }}
                className="flex gap-2"
                dir="ltr"
              >
                <input
                  type="text"
                  value={newExpr}
                  onChange={(e) => setNewExpr(e.target.value)}
                  placeholder="sin(x), cos(x), x^3 - x"
                  className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 font-mono text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
                <button
                  type="submit"
                  aria-label={t.addFunction}
                  className="px-3 py-2 rounded-xl text-white font-medium text-sm flex items-center gap-1 shrink-0"
                  style={{ backgroundColor: 'var(--calc-accent)' }}
                >
                  <Plus className="w-4 h-4" />
                  <span>{t.drawGraph}</span>
                </button>
              </form>
            </div>

            {/* Mathematical Analysis Summary */}
            {analysis && (
              <div className="rounded-3xl bg-white dark:bg-[#0A1226] border border-slate-200 dark:border-slate-800 p-4 space-y-2.5 text-sm">
                {analysis.extrema.map((ext, i) => (
                  <div key={i} className="flex justify-between gap-2 font-mono">
                    <span className="text-slate-500 dark:text-slate-400 capitalize">
                      {ext.type === 'min' ? 'Min' : 'Max'} :
                    </span>
                    <span className="text-slate-900 dark:text-white tabular-nums" dir="ltr">
                      ({ext.x}, {ext.y})
                    </span>
                  </div>
                ))}
                {analysis.symmetry && (
                  <div className="flex justify-between gap-2 font-mono">
                    <span className="text-slate-500 dark:text-slate-400">{t.symmetry} :</span>
                    <span className="text-slate-900 dark:text-white" dir="ltr">
                      {analysis.symmetry}
                    </span>
                  </div>
                )}
                <div className="flex justify-between gap-2 font-mono">
                  <span className="text-slate-500 dark:text-slate-400">{t.roots} :</span>
                  <span className="text-emerald-600 dark:text-emerald-400 text-right tabular-nums" dir="ltr">
                    {analysis.roots.length > 0 ? analysis.roots.join(', ') : 'None in view'}
                  </span>
                </div>
                {analysis.inflections.length > 0 && (
                  <div className="flex justify-between gap-2 font-mono">
                    <span className="text-slate-500 dark:text-slate-400">{t.inflections} :</span>
                    <span className="text-slate-900 dark:text-white tabular-nums" dir="ltr">
                      {analysis.inflections.map((p) => `(${p.x}, ${p.y})`).join(', ')}
                    </span>
                  </div>
                )}
                {intersections.length > 0 && (
                  <div className="flex justify-between gap-2 font-mono">
                    <span className="text-slate-500 dark:text-slate-400">{t.intersections} :</span>
                    <span className="text-amber-600 dark:text-amber-400 text-right tabular-nums" dir="ltr">
                      {intersections.map((p) => `(${p.x}, ${p.y})`).join(', ')}
                    </span>
                  </div>
                )}
                <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-1 text-xs">
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-500 dark:text-slate-400">{t.domain}</span>
                    <span className="font-mono text-slate-700 dark:text-slate-300" dir="ltr">
                      {analysis.domainNote}
                    </span>
                  </div>
                  {analysis.rangeEstimate && (
                    <div className="flex justify-between gap-2">
                      <span className="text-slate-500 dark:text-slate-400">{t.range}</span>
                      <span className="font-mono text-slate-700 dark:text-slate-300 tabular-nums" dir="ltr">
                        [{analysis.rangeEstimate[0]}, {analysis.rangeEstimate[1]}]
                      </span>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      ) : (
        /* 3D Surface Plotter */
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center gap-2 p-3 rounded-2xl bg-white dark:bg-[#0A1226] border border-slate-200 dark:border-slate-800" dir="ltr">
            <span className="font-mono text-sm text-slate-500 dark:text-slate-400">z =</span>
            <input
              type="text"
              value={expr3D}
              onChange={(e) => setExpr3D(e.target.value)}
              placeholder="sin(sqrt(x^2 + y^2)) * 2"
              aria-label="3D surface equation z = f(x, y)"
              className="flex-1 min-w-[200px] bg-transparent font-mono text-sm text-slate-900 dark:text-white focus:outline-none"
            />
            <div className="flex gap-1.5">
              {['sin(sqrt(x^2 + y^2)) * 2', 'cos(x) * sin(y) * 2', '(x^2 - y^2) / 6'].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setExpr3D(preset)}
                  className="px-2.5 py-1 rounded-lg text-xs font-mono bg-slate-100 dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:border-blue-500/40 border border-slate-200 dark:border-slate-800"
                >
                  {preset.slice(0, 12)}…
                </button>
              ))}
            </div>
          </div>
          <div className="rounded-3xl overflow-hidden border border-slate-200 dark:border-slate-800 shadow-lg">
            <canvas
              ref={canvas3dRef}
              data-testid="graph-3d-canvas"
              className="w-full h-[400px] sm:h-[480px] block cursor-grab active:cursor-grabbing touch-none"
              onMouseDown={(e) => {
                drag3dRef.current = { x: e.clientX, y: e.clientY, yaw, pitch };
              }}
              onMouseMove={(e) => {
                if (!drag3dRef.current) return;
                const dx = e.clientX - drag3dRef.current.x;
                const dy = e.clientY - drag3dRef.current.y;
                setYaw(drag3dRef.current.yaw + dx * 0.008);
                setPitch(Math.max(0.1, Math.min(1.4, drag3dRef.current.pitch + dy * 0.008)));
              }}
              onMouseUp={() => {
                drag3dRef.current = null;
              }}
              onMouseLeave={() => {
                drag3dRef.current = null;
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
}
