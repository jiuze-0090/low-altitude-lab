import { useCallback, useMemo, useRef, useState } from 'react'

import type { Vec2 } from '@/lib/route-math'
import { closePolygonCheck, distance, vecToBearing } from '@/lib/route-math'

/**
 * 航线规划 · SVG 俯视画布
 * ---------------------------------------------------------------------------
 * 米制坐标（x 东 +、y 北 +）↔ 屏幕坐标（y 向下）在渲染层翻转，
 * 几何库内部不碰屏幕坐标（方案 §7 坑 1）。
 *
 * 交互：
 *   · 点拖拽改坐标 —— Pointer Events 统一鼠标/触摸，setPointerCapture
 *   · 空白处拖拽平移画布、滚轮缩放（以指针为锚）
 *   · 点击空白按"相对坐标录入"的当前基准加点
 *   · 键盘：选中点后方向键微调（1m，Shift 10m）
 */

export interface CanvasPoint {
  id: number
  pos: Vec2
}

interface Props {
  points: CanvasPoint[]
  /** H 点（起飞点）——固定在米制原点，不可拖动 */
  home: Vec2
  selectedId: number | null
  onSelect: (id: number | null) => void
  onMovePoint: (id: number, pos: Vec2) => void
  /** 点击空白处，在该屏幕位置对应的米制坐标加点 */
  onAddAt: (pos: Vec2) => void
  /** 当前录入基准点（高亮显示，从它按方位距离延伸虚线） */
  anchor: Vec2
  /** 是否显示方位/距离标注 */
  showLabels: boolean
}

const VB_W = 640
const VB_H = 480
const CENTER = { x: VB_W / 2, y: VB_H / 2 }
/** 初始缩放：1 米 = 2.2 px，30m 边长约 66px，R02 图形居中好读 */
const SCALE_MIN = 0.4
const SCALE_MAX = 12

export default function RouteCanvas({
  points,
  home,
  selectedId,
  onSelect,
  onMovePoint,
  onAddAt,
  anchor,
  showLabels,
}: Props) {
  const svgRef = useRef<SVGSVGElement | null>(null)
  const [scale, setScale] = useState(2.2)
  const [offset, setOffset] = useState<Vec2>({ x: 0, y: 0 })
  const [draggingId, setDraggingId] = useState<number | null>(null)
  const [panning, setPanning] = useState(false)
  const panStart = useRef<{ clientX: number; clientY: number; ox: number; oy: number } | null>(null)

  /** 米制 → SVG：y 翻转；offset 是屏幕像素平移 */
  const toScreen = useCallback(
    (p: Vec2): Vec2 => ({
      x: CENTER.x + (p.x - home.x) * scale + offset.x,
      y: CENTER.y - (p.y - home.y) * scale + offset.y,
    }),
    [home.x, home.y, scale, offset],
  )

  /** 屏幕（client 坐标）→ SVG viewBox 坐标 → 米制 */
  const clientToMeters = useCallback(
    (clientX: number, clientY: number): Vec2 => {
      const svg = svgRef.current
      if (!svg) return home
      const ctm = svg.getScreenCTM()
      if (!ctm) return home
      const pt = svg.createSVGPoint()
      pt.x = clientX
      pt.y = clientY
      const vb = pt.matrixTransform(ctm.inverse())
      return {
        x: home.x + (vb.x - CENTER.x - offset.x) / scale,
        y: home.y - (vb.y - CENTER.y - offset.y) / scale,
      }
    },
    [home.x, home.y, offset.x, offset.y, scale],
  )

  /** 网格步长：随缩放自动选 5/10/25/50/100m，保证屏幕上 40~110px 一格 */
  const gridStep = useMemo(() => {
    const candidates = [5, 10, 25, 50, 100, 200]
    for (const step of candidates) if (step * scale >= 40) return step
    return 200
  }, [scale])

  const gridLines = useMemo(() => {
    const lines: Array<{ key: string; x1: number; y1: number; x2: number; y2: number; major: boolean }> = []
    // 覆盖整个 viewBox 需要的米制范围（取四角，反算米制后取整到步长）
    const corners = [
      clientToMetersView(-VB_W, -VB_H),
      clientToMetersView(-VB_W, VB_H * 2),
      clientToMetersView(VB_W * 2, -VB_H),
      clientToMetersView(VB_W * 2, VB_H * 2),
    ]
    const minX = Math.floor(Math.min(...corners.map((c) => c.x)) / gridStep) * gridStep
    const maxX = Math.ceil(Math.max(...corners.map((c) => c.x)) / gridStep) * gridStep
    const minY = Math.floor(Math.min(...corners.map((c) => c.y)) / gridStep) * gridStep
    const maxY = Math.ceil(Math.max(...corners.map((c) => c.y)) / gridStep) * gridStep
    for (let x = minX; x <= maxX; x += gridStep) {
      const s = toScreen({ x, y: 0 })
      lines.push({
        key: `gx${x}`,
        x1: s.x,
        y1: toScreen({ x, y: maxY }).y,
        x2: s.x,
        y2: toScreen({ x, y: minY }).y,
        major: Math.abs(x) < 1e-9,
      })
    }
    for (let y = minY; y <= maxY; y += gridStep) {
      const s = toScreen({ x: 0, y })
      lines.push({
        key: `gy${y}`,
        x1: toScreen({ x: minX, y }).x,
        y1: s.y,
        x2: toScreen({ x: maxX, y }).x,
        y2: s.y,
        major: Math.abs(y) < 1e-9,
      })
    }
    return lines
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scale, offset.x, offset.y, gridStep, home.x, home.y])

  /** viewBox 像素 → 米制（用当前变换反算，供网格范围用，不依赖 DOM） */
  function clientToMetersView(vx: number, vy: number): Vec2 {
    return {
      x: home.x + (vx - CENTER.x - offset.x) / scale,
      y: home.y - (vy - CENTER.y - offset.y) / scale,
    }
  }

  /* ── 点拖拽 ───────────────────────────────────────────────────────── */
  const onPointPointerDown = useCallback(
    (e: React.PointerEvent<SVGCircleElement>, id: number) => {
      e.preventDefault()
      e.stopPropagation()
      e.currentTarget.setPointerCapture(e.pointerId)
      setDraggingId(id)
      onSelect(id)
    },
    [onSelect],
  )

  const onPointPointerMove = useCallback(
    (e: React.PointerEvent<SVGCircleElement>, id: number) => {
      if (draggingId !== id) return
      e.preventDefault()
      onMovePoint(id, clientToMeters(e.clientX, e.clientY))
    },
    [draggingId, clientToMeters, onMovePoint],
  )

  const endPointDrag = useCallback((e: React.PointerEvent<SVGCircleElement>) => {
    if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId)
    setDraggingId(null)
  }, [])

  /* ── 画布平移 ─────────────────────────────────────────────────────── */
  const onCanvasPointerDown = useCallback(
    (e: React.PointerEvent<SVGSVGElement>) => {
      if (e.button !== 0) return
      e.currentTarget.setPointerCapture(e.pointerId)
      setPanning(true)
      panStart.current = { clientX: e.clientX, clientY: e.clientY, ox: offset.x, oy: offset.y }
    },
    [offset.x, offset.y],
  )

  const onCanvasPointerMove = useCallback(
    (e: React.PointerEvent<SVGSVGElement>) => {
      if (!panning || !panStart.current) return
      const svg = svgRef.current
      const ctm = svg?.getScreenCTM()
      if (!ctm) return
      // client 像素差 → viewBox 单位差（ctm 的缩放系数）
      const vbPerPx = 1 / Math.hypot(ctm.a, ctm.b)
      setOffset({
        x: panStart.current.ox + (e.clientX - panStart.current.clientX) * vbPerPx,
        y: panStart.current.oy + (e.clientY - panStart.current.clientY) * vbPerPx,
      })
    },
    [panning],
  )

  const endPan = useCallback((e: React.PointerEvent<SVGSVGElement>) => {
    if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId)
    setPanning(false)
    panStart.current = null
  }, [])

  /* ── 滚轮缩放（以指针为锚，缩放前后指针下的米制坐标不变） ────────── */
  const onWheel = useCallback(
    (e: React.WheelEvent<SVGSVGElement>) => {
      e.preventDefault()
      const svg = svgRef.current
      const ctm = svg?.getScreenCTM()
      if (!ctm) return
      const pt = svg!.createSVGPoint()
      pt.x = e.clientX
      pt.y = e.clientY
      const vb = pt.matrixTransform(ctm.inverse())
      const before = clientToMetersView(vb.x, vb.y)
      const next = Math.min(SCALE_MAX, Math.max(SCALE_MIN, scale * (e.deltaY < 0 ? 1.12 : 1 / 1.12)))
      // 求新 offset，使 before 仍落在 (vb.x, vb.y)
      const nx = CENTER.x + (before.x - home.x) * next
      const ny = CENTER.y - (before.y - home.y) * next
      setScale(next)
      setOffset({ x: vb.x - nx, y: vb.y - ny })
    },
    [scale, home.x, home.y],
  )

  /** 点击空白：平移没移动过则视为"在此加点" */
  const canvasClick = useCallback(
    (e: React.MouseEvent<SVGSVGElement>) => {
      const moved = panStart.current && Math.hypot(
        (panStart.current.clientX - e.clientX),
        (panStart.current.clientY - e.clientY),
      ) > 4
      if (!moved) onAddAt(clientToMeters(e.clientX, e.clientY))
    },
    [clientToMeters],
  )

  const homeS = toScreen(home)
  const anchorS = toScreen(anchor)
  const pointScreens = points.map((p) => ({ ...p, s: toScreen(p.pos) }))
  const pathD = points.length
    ? `M ${homeS.x} ${homeS.y} ${pointScreens.map((p) => `L ${p.s.x} ${p.s.y}`).join(' ')}`
    : ''
  const closure = closePolygonCheck([home, ...points.map((p) => p.pos)], 1)

  /** 边的方位/距离标注（取每条边中点） */
  const edgeLabels = useMemo(() => {
    if (!showLabels) return []
    const all = [{ id: 0, pos: home }, ...points]
    const out: Array<{ key: string; x: number; y: number; text: string }> = []
    for (let i = 0; i < all.length - 1; i++) {
      const a = all[i]
      const b = all[i + 1]
      const d = distance(a.pos, b.pos)
      if (d < 0.5) continue
      const bearing = vecToBearing(b.pos.x - a.pos.x, b.pos.y - a.pos.y)
      const mid = toScreen({ x: (a.pos.x + b.pos.x) / 2, y: (a.pos.y + b.pos.y) / 2 })
      out.push({
        key: `edge${i}`,
        x: mid.x,
        y: mid.y - 8,
        text: `${bearing.toFixed(1)}° · ${d.toFixed(1)}m`,
      })
    }
    return out
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [points, home, showLabels, toScreen])

  return (
    <div className="flex flex-col gap-2">
      <svg
        ref={svgRef}
        viewBox={`0 0 ${VB_W} ${VB_H}`}
        className="w-full touch-none select-none rounded-md border border-panel-line bg-panel-raised"
        style={{ aspectRatio: `${VB_W} / ${VB_H}` }}
        role="img"
        aria-label={`航线规划画布，已画 ${points.length} 个航点。可拖动航点改位置，空白处拖动平移，滚轮缩放，点击空白处加点。`}
        onPointerDown={onCanvasPointerDown}
        onPointerMove={onCanvasPointerMove}
        onPointerUp={(e) => {
          endPan(e)
          canvasClick(e as unknown as React.MouseEvent<SVGSVGElement>)
        }}
        onPointerCancel={endPan}
        onWheel={onWheel}
      >
        <defs>
          <marker id="rp-arrow" markerWidth="7" markerHeight="7" refX="6" refY="3.5" orient="auto">
            <path d="M0,0 L7,3.5 L0,7 z" fill="#8ba8ff" />
          </marker>
        </defs>

        {/* 网格 */}
        <g opacity="0.16">
          {gridLines.map((l) => (
            <line
              key={l.key}
              x1={l.x1}
              y1={l.y1}
              x2={l.x2}
              y2={l.y2}
              stroke={l.major ? '#ffc46b' : '#8ba8ff'}
              strokeWidth={l.major ? 1 : 0.5}
            />
          ))}
        </g>

        {/* 北向指示 */}
        <g transform="translate(24,28)">
          <line x1="0" y1="14" x2="0" y2="0" stroke="#8ba8ff" strokeWidth="1.6" markerEnd="url(#rp-arrow)" />
          <text x="0" y="-4" textAnchor="middle" fontSize="11" fontWeight="bold" fill="#a8bcd6" fontFamily="monospace">N</text>
        </g>

        {/* 航线 */}
        {pathD && (
          <path d={pathD} fill="none" stroke="#4a90d9" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        )}
        {/* 闭合虚线：末点 → H 点 */}
        {points.length >= 2 && (
          <line
            x1={pointScreens[pointScreens.length - 1].s.x}
            y1={pointScreens[pointScreens.length - 1].s.y}
            x2={homeS.x}
            y2={homeS.y}
            stroke={closure.closed ? '#5fd39a' : '#ff8b82'}
            strokeWidth="1.6"
            strokeDasharray="5 4"
          />
        )}

        {/* 边标注 */}
        {edgeLabels.map((l) => (
          <text key={l.key} x={l.x} y={l.y} textAnchor="middle" fontSize="9" fill="#a8bcd6" fontFamily="monospace">
            {l.text}
          </text>
        ))}

        {/* 录入基准点（虚线圈） */}
        {points.length > 0 && (
          <circle cx={anchorS.x} cy={anchorS.y} r="13" fill="none" stroke="#ffc46b" strokeWidth="1.2" strokeDasharray="3 2" opacity="0.8" />
        )}

        {/* H 点（起飞点，固定） */}
        <g pointerEvents="none">
          <circle cx={homeS.x} cy={homeS.y} r="9" fill="#1d2f4d" stroke="#ffc46b" strokeWidth="2" />
          <text x={homeS.x} y={homeS.y + 3.5} textAnchor="middle" fontSize="9" fontWeight="bold" fill="#ffc46b" fontFamily="monospace">H</text>
        </g>

        {/* 航点 */}
        {pointScreens.map((p) => {
          const sel = p.id === selectedId
          const dragging = p.id === draggingId
          return (
            <g key={p.id}>
              {/* 透明大命中圆：触摸友好 ~44px */}
              <circle
                cx={p.s.x}
                cy={p.s.y}
                r="21"
                fill="transparent"
                className="cursor-grab active:cursor-grabbing"
                onPointerDown={(e) => onPointPointerDown(e, p.id)}
                onPointerMove={(e) => onPointPointerMove(e, p.id)}
                onPointerUp={endPointDrag}
                onPointerCancel={endPointDrag}
                role="button"
                aria-label={`航点 ${p.id}，拖动改位置`}
                tabIndex={0}
                onKeyDown={(e) => {
                  const step = e.shiftKey ? 10 : 1
                  let dx = 0
                  let dy = 0
                  if (e.key === 'ArrowLeft') dx = -step
                  else if (e.key === 'ArrowRight') dx = step
                  else if (e.key === 'ArrowUp') dy = step
                  else if (e.key === 'ArrowDown') dy = -step
                  else return
                  e.preventDefault()
                  onMovePoint(p.id, { x: p.pos.x + dx, y: p.pos.y + dy })
                }}
              />
              {/* 可见点 */}
              <circle
                cx={p.s.x}
                cy={p.s.y}
                r={dragging ? 9 : sel ? 8 : 7}
                fill={sel ? '#ff6b35' : '#4a90d9'}
                stroke="#ffffff"
                strokeWidth="1.8"
                pointerEvents="none"
              />
              <text
                x={p.s.x}
                y={p.s.y - 14}
                textAnchor="middle"
                fontSize="10"
                fontWeight="bold"
                fill={sel ? '#ff9a6e' : '#a8bcd6'}
                fontFamily="monospace"
                pointerEvents="none"
              >
                {p.id}
              </text>
            </g>
          )
        })}
      </svg>

      <div className="flex flex-wrap items-center justify-between gap-2 text-2xs text-panel-muted">
        <span>拖动航点改位置 · 空白拖动平移 · 滚轮缩放 · 点空白加点 · 选中后方向键微调</span>
        <span className="tnum">
          网格 {gridStep}m · 缩放 {scale.toFixed(1)}×
          <button
            type="button"
            onClick={() => {
              setScale(2.2)
              setOffset({ x: 0, y: 0 })
            }}
            className="ml-2 rounded border border-panel-line px-1.5 py-0.5 text-panel-text hover:border-primary"
          >
            复位视图
          </button>
        </span>
      </div>
    </div>
  )
}
