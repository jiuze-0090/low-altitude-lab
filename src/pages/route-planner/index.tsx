import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, RotateCcw, Trash2, Undo2, MapPin, Plus } from 'lucide-react'

import PageHeader from '@/components/ui/PageHeader'
import { siteMeta } from '@/content'
import { routeTaskById } from '@/content/route-tasks'
import { closePolygonCheck, distance, polarAdd, vecToBearing } from '@/lib/route-math'
import type { Vec2 } from '@/lib/route-math'
import RouteCanvas from './RouteCanvas'
import type { CanvasPoint } from './RouteCanvas'

/**
 * 航线规划 · 地面站练习器（M1 编辑器内核）
 * ---------------------------------------------------------------------------
 * 本里程碑只做「编辑器内核 + R02 手画」最小闭环：
 *   · 相对坐标录入（方位+距离逐点加）——考题给的就是这种描述
 *   · 画布点选 / 拖拽 / 平移缩放、删点插点撤销
 *   · 闭合差实时读数（用 closePolygonCheck，不靠人眼）
 * 自动判分（M4）等教练补写清单 v3 回收后再接，当前不臆造答案。
 */

const TASK_ID = 'R02'
const HOME: Vec2 = { x: 0, y: 0 }

/** 历史快照：每次改动前压栈，撤销时 pop 恢复 */
interface Snapshot {
  points: CanvasPoint[]
  nextId: number
}

export default function RoutePlannerPage() {
  const task = routeTaskById.get(TASK_ID)!
  const [points, setPoints] = useState<CanvasPoint[]>([])
  const [nextId, setNextId] = useState(1)
  const [history, setHistory] = useState<Snapshot[]>([])
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [showLabels, setShowLabels] = useState(true)

  // 相对坐标录入表单
  const [anchorId, setAnchorId] = useState<number | 'H'>('H')
  const [bearing, setBearing] = useState(0)
  const [dist, setDist] = useState(30)

  useEffect(() => {
    document.title = siteMeta.titleTemplate.replace('%s', '航线规划练习器')
    const tag = document.querySelector('meta[name="description"]')
    if (tag) tag.setAttribute('content', '按方位和距离逐点规划航线，实时看闭合差——地面站操作手感练习。')
  }, [])

  /** 压栈当前状态，再执行变更。所有写 points/nextId 的操作走这里 */
  const commit = useCallback(
    (mutate: (prev: CanvasPoint[], id: number) => { points: CanvasPoint[]; nextId: number }) => {
      setHistory((h) => [...h.slice(-49), { points, nextId }])
      const next = mutate(points, nextId)
      setPoints(next.points)
      setNextId(next.nextId)
    },
    [points, nextId],
  )

  /** 录入基准点的米制坐标 */
  const anchorPos = useMemo(
    () => (anchorId === 'H' ? HOME : points.find((p) => p.id === anchorId)?.pos ?? HOME),
    [anchorId, points],
  )

  /** 按"方位 + 距离"加点（相对坐标编辑器核心） */
  const addByRelative = useCallback(() => {
    if (!Number.isFinite(bearing) || !Number.isFinite(dist) || dist <= 0) return
    const pos = polarAdd(anchorPos, bearing, dist)
    commit((prev, id) => ({ points: [...prev, { id, pos }], nextId: id + 1 }))
    // 连续描绘：加点后自动以下一个点为基准
    setSelectedId(nextId)
    setAnchorId(nextId)
  }, [anchorPos, bearing, dist, commit, nextId])

  /** 在画布点击位置加点（自由模式） */
  const addAt = useCallback(
    (pos: Vec2) => {
      commit((prev, id) => ({ points: [...prev, { id, pos }], nextId: id + 1 }))
      setSelectedId(nextId)
    },
    [commit, nextId],
  )

  /** 拖动点改坐标：拖动过程不入历史栈，只在拖动开始那一下压一次 */
  const movePoint = useCallback(
    (id: number, pos: Vec2) => {
      setPoints((prev) => prev.map((p) => (p.id === id ? { ...p, pos } : p)))
    },
    [],
  )

  const deletePoint = useCallback(
    (id: number) => {
      commit((prev) => ({ points: prev.filter((p) => p.id !== id), nextId }))
      if (selectedId === id) setSelectedId(null)
      if (anchorId === id) setAnchorId('H')
    },
    [commit, nextId, selectedId, anchorId],
  )

  const undo = useCallback(() => {
    if (history.length === 0) return
    const last = history[history.length - 1]
    setPoints(last.points)
    setNextId(last.nextId)
    setHistory((h) => h.slice(0, -1))
    setSelectedId(null)
  }, [history])

  const reset = useCallback(() => {
    commit(() => ({ points: [], nextId: 1 }))
    setSelectedId(null)
    setAnchorId('H')
  }, [commit])

  /** 闭合差与逐点读数。航线从 H 点起飞，闭合判定必须把 H 点算作首点，
   *  与 RouteCanvas 的口径完全一致（否则两处读数打架）。 */
  const closure = useMemo(
    () => closePolygonCheck([HOME, ...points.map((p) => p.pos)], 1),
    [points],
  )
  const rows = useMemo(() => {
    const all = [{ id: 0, pos: HOME }, ...points]
    return points.map((p, i) => {
      const from = all[i]
      const d = distance(from.pos, p.pos)
      const b = d > 0.01 ? vecToBearing(p.pos.x - from.pos.x, p.pos.y - from.pos.y) : null
      return { point: p, fromId: from.id, bearing: b, dist: d }
    })
  }, [points])

  return (
    <div className="page-enter">
      <PageHeader
        eyebrow="工具 · 航线规划"
        title="地面站练习器"
        description="按方位和距离逐点规划航线，实时看闭合差。先练操作手感——自动判分在题目定稿后接入。"
      />

      <div className="shell flex flex-col gap-6 py-8 sm:py-10">
        {/* 题面卡 */}
        <section className="card overflow-hidden">
          <div className="flex items-start gap-3 border-b border-hairline bg-canvas px-5 py-4">
            <MapPin size={16} className="mt-0.5 shrink-0 text-primary-text" aria-hidden="true" />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-sm font-bold text-ink">{task.id} · {task.title}</h2>
                <span className="rounded-pill bg-primary-soft px-2 py-0.5 text-2xs font-semibold text-primary-text">
                  手画练习
                </span>
              </div>
              <p className="mt-1 text-xs leading-relaxed text-ink-soft">{task.structure}</p>
            </div>
          </div>
          <div className="grid gap-4 px-5 py-4 sm:grid-cols-2">
            <div>
              <p className="text-2xs font-bold uppercase tracking-wider text-ink-muted">几何约束</p>
              <p className="mt-1 text-sm text-ink">{task.dimensions}</p>
            </div>
            <div>
              <p className="text-2xs font-bold uppercase tracking-wider text-ink-muted">参数要求</p>
              <p className="mt-1 text-sm text-ink">
                高度 {task.params.alt}m · 水平 {task.params.hSpeed}m/s · 垂直 {task.params.vSpeed}m/s ·{' '}
                {task.params.turn}
              </p>
            </div>
          </div>
          <ul className="border-t border-hairline bg-canvas px-5 py-3 text-2xs leading-relaxed text-ink-muted">
            {task.tips.map((t) => (
              <li key={t}>· {t}</li>
            ))}
          </ul>
        </section>

        {/* 主体：画布 + 右侧面板 */}
        <div className="grid gap-5 lg:grid-cols-[1.4fr_1fr]">
          {/* 画布区 */}
          <section className="card overflow-hidden">
            <div className="flex items-center justify-between gap-2 border-b border-hairline bg-canvas px-4 py-3">
              <h3 className="text-xs font-bold text-ink">俯视画布</h3>
              <div className="flex items-center gap-2">
                <label className="flex cursor-pointer items-center gap-1.5 text-2xs text-ink-soft">
                  <input
                    type="checkbox"
                    checked={showLabels}
                    onChange={(e) => setShowLabels(e.target.checked)}
                    className="accent-[var(--c-primary)]"
                  />
                  边长标注
                </label>
                <button
                  type="button"
                  onClick={undo}
                  disabled={history.length === 0}
                  className="inline-flex items-center gap-1 rounded border border-border-strong bg-surface px-2 py-1 text-2xs text-ink transition-colors hover:border-primary disabled:opacity-40"
                >
                  <Undo2 size={12} aria-hidden="true" /> 撤销
                </button>
                <button
                  type="button"
                  onClick={reset}
                  disabled={points.length === 0}
                  className="inline-flex items-center gap-1 rounded border border-border-strong bg-surface px-2 py-1 text-2xs text-ink transition-colors hover:border-primary disabled:opacity-40"
                >
                  <RotateCcw size={12} aria-hidden="true" /> 清空
                </button>
              </div>
            </div>
            <div className="p-3">
              <RouteCanvas
                points={points}
                home={HOME}
                selectedId={selectedId}
                onSelect={setSelectedId}
                onMovePoint={movePoint}
                onAddAt={addAt}
                anchor={anchorPos}
                showLabels={showLabels}
              />
            </div>
            {/* 闭合差读数：判分自查的唯一口径 */}
            <div
              className={`flex items-center justify-between gap-2 border-t px-4 py-2.5 text-xs ${
                closure.closed
                  ? 'border-panel-line bg-panel-raised text-panel-ok'
                  : 'border-panel-line bg-panel-raised text-panel-bad'
              }`}
            >
              <span className="font-semibold">
                {points.length < 2 ? '画 2 个点以上开始检测闭合' : closure.closed ? '✓ 航线已闭合' : '✗ 航线未闭合'}
              </span>
              <span className="tnum">
                末点回 H 点：{closure.gap.toFixed(2)} m（容差 1m）
              </span>
            </div>
          </section>

          {/* 右侧：录入 + 点表 */}
          <div className="flex flex-col gap-5">
            {/* 相对坐标录入 */}
            <section className="card overflow-hidden">
              <div className="border-b border-hairline bg-canvas px-4 py-3">
                <h3 className="text-xs font-bold text-ink">相对坐标录入</h3>
                <p className="mt-0.5 text-2xs text-ink-muted">从基准点按方位角 + 距离加一个航点</p>
              </div>
              <div className="flex flex-col gap-3 px-4 py-4">
                <label className="flex flex-col gap-1">
                  <span className="text-2xs font-medium text-ink-soft">基准点</span>
                  <select
                    value={anchorId}
                    onChange={(e) => setAnchorId(e.target.value === 'H' ? 'H' : Number(e.target.value))}
                    className="rounded-md border border-hairline bg-surface px-2.5 py-1.5 text-sm text-ink outline-none focus-visible:shadow-focus"
                  >
                    <option value="H">H 点（起飞点）</option>
                    {points.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.id} 号点
                      </option>
                    ))}
                  </select>
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <label className="flex flex-col gap-1">
                    <span className="text-2xs font-medium text-ink-soft">方位角 (°)</span>
                    <input
                      type="number"
                      step={1}
                      min={0}
                      max={359}
                      value={bearing}
                      onChange={(e) => setBearing(Number(e.target.value))}
                      className="tnum rounded-md border border-hairline bg-surface px-2.5 py-1.5 text-sm text-ink outline-none focus-visible:shadow-focus"
                    />
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="text-2xs font-medium text-ink-soft">距离 (m)</span>
                    <input
                      type="number"
                      step={1}
                      min={0.1}
                      value={dist}
                      onChange={(e) => setDist(Number(e.target.value))}
                      className="tnum rounded-md border border-hairline bg-surface px-2.5 py-1.5 text-sm text-ink outline-none focus-visible:shadow-focus"
                    />
                  </label>
                </div>
                <p className="text-2xs text-ink-muted">
                  方位北零顺时针：0° 正北 · 90° 正东 · 180° 正南 · 270° 正西
                </p>
                <button
                  type="button"
                  onClick={addByRelative}
                  disabled={dist <= 0}
                  className="inline-flex items-center justify-center gap-1.5 rounded-md bg-primary px-4 py-2.5 text-sm font-bold text-white transition-colors hover:bg-primary-strong disabled:opacity-40"
                >
                  <Plus size={15} aria-hidden="true" /> 添加航点
                </button>
              </div>
            </section>

            {/* 点表 */}
            <section className="card overflow-hidden">
              <div className="flex items-center justify-between border-b border-hairline bg-canvas px-4 py-3">
                <h3 className="text-xs font-bold text-ink">航点列表（{points.length}）</h3>
                <span className="text-2xs text-ink-muted">点行可选中，垃圾桶删除</span>
              </div>
              {points.length === 0 ? (
                <p className="px-4 py-6 text-center text-xs text-ink-muted">
                  还没有航点。用左侧录入框或点击画布空白处开始。
                </p>
              ) : (
                <ul className="divide-y divide-hairline">
                  {rows.map(({ point, fromId, bearing: b, dist: d }) => (
                    <li
                      key={point.id}
                      onClick={() => setSelectedId(point.id)}
                      className={`flex items-center gap-2 px-4 py-2.5 text-xs transition-colors ${
                        selectedId === point.id ? 'bg-primary-soft' : 'hover:bg-canvas'
                      }`}
                    >
                      <span
                        className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-2xs font-bold ${
                          selectedId === point.id ? 'bg-primary text-white' : 'bg-panel-raised text-panel-text'
                        }`}
                      >
                        {point.id}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="tnum text-ink">
                          距 {fromId === 0 ? 'H' : fromId} 点 · {b === null ? '—' : `${b.toFixed(1)}°`} /{' '}
                          {d.toFixed(1)}m
                        </p>
                        <p className="tnum text-2xs text-ink-muted">
                          x {point.pos.x.toFixed(1)} · y {point.pos.y.toFixed(1)}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation()
                          deletePoint(point.id)
                        }}
                        aria-label={`删除 ${point.id} 号点`}
                        className="rounded p-1.5 text-ink-muted transition-colors hover:bg-panel-bad/10 hover:text-panel-bad"
                      >
                        <Trash2 size={14} aria-hidden="true" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </div>

        {/* 能力边界：明说当前版覆盖什么、判分为何未开放、后续怎么补
            —— 借鉴「宁可标注未覆盖，不把没把握的写成结论」的诚实口径 */}
        <section
          className="card overflow-hidden"
          aria-label="当前版本能力边界"
        >
          <div className="border-b border-hairline bg-canvas px-5 py-3">
            <h3 className="text-xs font-bold text-ink">当前版本能力边界</h3>
          </div>
          <dl className="grid gap-4 px-5 py-4 text-xs leading-relaxed sm:grid-cols-3">
            <div>
              <dt className="font-bold text-ink">已开放</dt>
              <dd className="mt-1 text-ink-soft">
                R02 矩形巡航航线手画练习：相对坐标逐点录入、画布编辑、
                闭合差实时读数（容差 1m）。练的是地面站操作手感。
              </dd>
            </div>
            <div>
              <dt className="font-bold text-ink">暂未开放</dt>
              <dd className="mt-1 text-ink-soft">
                自动判分与逐航点对错定位。原因：题库参考答案与推导由教研组
                定稿中，未定稿的判分标准宁可不给，也不按猜测打分误导备考。
              </dd>
            </div>
            <div>
              <dt className="font-bold text-ink">后续计划</dt>
              <dd className="mt-1 text-ink-soft">
                题目定稿后接入判分（M4），再补航线模板变换、参数面板与
                限时教学模式（M2/M3/M5）。开放一项标注一项。
              </dd>
            </div>
          </dl>
        </section>

        <p className="border-t border-hairline pt-5 text-xs leading-relaxed text-ink-muted">
          这是练习器，不替代考场地面站软件。自动判分将在题目参考答案定稿后接入。
          原理讲解见{' '}
          <Link to="/principles" className="text-primary-text underline underline-offset-2">
            原理目录
          </Link>
          ；其他{' '}
          <Link to="/tools" className="text-primary-text underline underline-offset-2">
            小工具
          </Link>
          。
          <Link to="/" className="ml-2 inline-flex items-center gap-1 text-primary-text underline underline-offset-2">
            <ArrowLeft size={12} aria-hidden="true" /> 返回首页
          </Link>
        </p>
      </div>
    </div>
  )
}
