/**
 * 航线规划 · 纯函数几何库
 * ---------------------------------------------------------------------------
 * 无 React 依赖，页面 / 判分 / 分步讲解全部复用同一套函数，
 * 避免"判分算一遍、讲解算一遍"导致结论打架（方案 §2 决策 2）。
 *
 * 坐标系：x 东 +、y 北 +；方位角北零顺时针；角度归一化 [0, 360)。
 * 所有函数纯计算，不碰 DOM / SVG，渲染层的 y 翻转不在这里做。
 */

import type { LatLng, Route, Vec2, Waypoint } from './types'

export type { Constraint, LatLng, Route, RouteTask, TurnMode, Vec2, Waypoint } from './types'

const RAD = Math.PI / 180
const DEG = 180 / Math.PI
/** 地球平均半径（米），WGS84  ellipsoid 平均，满足考试尺度 <0.5m 精度 */
const EARTH_R = 6371008.8

/** 角度归一化到 [0, 360)，兼容负数与超过一圈的输入 */
export function normalizeAngle(deg: number): number {
  const r = deg % 360
  return r < 0 ? r + 360 : r
}

/** 方位 + 距离 → 米制偏移。bearing 北零顺时针：0°→(0,+d)，90°→(+d,0) */
export function bearingToVec(bearing: number, dist: number): Vec2 {
  const rad = bearing * RAD
  return { x: dist * Math.sin(rad), y: dist * Math.cos(rad) }
}

/** 米制偏移 → 方位角。注意 atan2(x, y) 的参数顺序：以正北为基准 */
export function vecToBearing(dx: number, dy: number): number {
  return normalizeAngle(Math.atan2(dx, dy) * DEG)
}

/** 从基准点按方位距离推出新点（相对坐标编辑器的核心） */
export function polarAdd(base: Vec2, bearing: number, dist: number): Vec2 {
  const v = bearingToVec(bearing, dist)
  return { x: base.x + v.x, y: base.y + v.y }
}

/**
 * 顶点方位 = 上一边方位 ± 内角转角。
 * dir = +1 顺加（顺时针推进），-1 逆减；结果归一化 [0,360)。
 */
export function vertexBearing(prevEdge: number, turnAngle: number, dir: 1 | -1): number {
  return normalizeAngle(prevEdge + dir * turnAngle)
}

/** 两点距离（米） */
export function distance(a: Vec2, b: Vec2): number {
  return Math.hypot(b.x - a.x, b.y - a.y)
}

export interface ClosureCheck {
  /** 首尾点距离（米） */
  gap: number
  /** 是否在容差内闭合 */
  closed: boolean
  from: Vec2
  to: Vec2
}

/**
 * 闭合差检测：报告末点回到首点的距离。
 * 判分引擎与"闭不上"自查一律以本函数输出为准，不靠人眼看（方案 §7 坑 3）。
 */
export function closePolygonCheck(points: Vec2[], tolerance = 1): ClosureCheck {
  if (points.length < 2) {
    const p = points[0] ?? { x: 0, y: 0 }
    return { gap: 0, closed: true, from: p, to: p }
  }
  const from = points[points.length - 1]
  const to = points[0]
  const gap = distance(from, to)
  return { gap, closed: gap <= tolerance, from, to }
}

/** 整体平移 */
export function translateRoute(route: Route, dx: number, dy: number): Route {
  return {
    ...route,
    waypoints: route.waypoints.map((p) => ({ ...p, x: p.x + dx, y: p.y + dy })),
  }
}

/**
 * 整体旋转，绕 center（米制坐标），角度顺时针为正（与方位角同向）。
 * 用精确三角函数一次算完，禁止逐点累加角度（避免误差累积）。
 */
export function rotateRoute(route: Route, center: Vec2, deg: number): Route {
  const rad = deg * RAD
  const cos = Math.cos(rad)
  const sin = Math.sin(rad)
  return {
    ...route,
    waypoints: route.waypoints.map((p) => {
      const dx = p.x - center.x
      const dy = p.y - center.y
      // 数学坐标系下顺时针为正：x' = dx·cos + dy·sin, y' = -dx·sin + dy·cos
      return {
        ...p,
        x: center.x + dx * cos + dy * sin,
        y: center.y - dx * sin + dy * cos,
      }
    }),
  }
}

/** 镜像：axis='x' 关于南北轴（x 取负），axis='y' 关于东西轴（y 取负） */
export function mirrorRoute(route: Route, axis: 'x' | 'y'): Route {
  return {
    ...route,
    waypoints: route.waypoints.map((p) => ({
      ...p,
      x: axis === 'x' ? -p.x : p.x,
      y: axis === 'y' ? -p.y : p.y,
    })),
  }
}

/**
 * 反序（飞行顺序倒过来）。
 * 保留每个点的 id 原编号——题面编号以考场原图为准，不重排（方案 §7 坑 2）。
 */
export function reverseRoute(route: Route): Route {
  return { ...route, waypoints: [...route.waypoints].reverse() }
}

/** 时钟方向 → 方位角。时针 = 时×30 + 分×0.5；12 点 = 正北 = 0° */
export function clockToBearing(hour: number, minute = 0): number {
  return normalizeAngle(hour * 30 + minute * 0.5)
}

/** 风向换算：气象风向 N° 是"风从哪来"。逆风航向=来向，顺风=来向+180 */
export function windToHeading(windDir: number, sense: 'upwind' | 'downwind'): number {
  return normalizeAngle(windDir + (sense === 'downwind' ? 180 : 0))
}

/** 经纬度 → 相对基准点的米制偏移（小范围平面近似，含纬度余弦修正） */
export function latlngToMeters(origin: LatLng, target: LatLng): Vec2 {
  const latRad = origin.lat * RAD
  return {
    x: (target.lng - origin.lng) * RAD * EARTH_R * Math.cos(latRad),
    y: (target.lat - origin.lat) * RAD * EARTH_R,
  }
}

/** 相对基准点的米制偏移 → 经纬度（latlngToMeters 的逆） */
export function metersToLatLng(origin: LatLng, offset: Vec2): LatLng {
  const latRad = origin.lat * RAD
  return {
    lat: origin.lat + (offset.y / EARTH_R) * DEG,
    lng: origin.lng + (offset.x / (EARTH_R * Math.cos(latRad))) * DEG,
  }
}

/** 正多边形顶点：给定边数 + 外接圆半径 + 起点方位 */
export function regularPolygon(sides: number, radius: number, startBearing = 0): Vec2[] {
  const step = 360 / sides
  return Array.from({ length: sides }, (_, i) => bearingToVec(startBearing + i * step, radius))
}

/** 圆形航线：圆周上均分 n 点，从 startBearing 起 */
export function circlePoints(center: Vec2, diameter: number, n: number, startBearing = 0): Vec2[] {
  const r = diameter / 2
  const step = 360 / n
  return Array.from({ length: n }, (_, i) => {
    const p = bearingToVec(startBearing + i * step, r)
    return { x: center.x + p.x, y: center.y + p.y }
  })
}

/**
 * 弓字扫描：lines 条平行线，每条长 lineLen，相邻间距 gap。
 * 从 startBearing 方向起步，折返点由 dir 交替（+1/-1）决定。
 */
export function serpentinePoints(
  lines: number,
  lineLen: number,
  gap: number,
  startBearing: number,
): Vec2[] {
  if (lines < 1) return []
  const pts: Vec2[] = []
  let cur: Vec2 = { x: 0, y: 0 }
  const along = startBearing
  const across = normalizeAngle(startBearing + 90)
  for (let i = 0; i < lines; i++) {
    const dirHeading = i % 2 === 0 ? along : normalizeAngle(along + 180)
    cur = polarAdd(cur, dirHeading, lineLen)
    pts.push({ ...cur })
    if (i < lines - 1) cur = polarAdd(cur, across, gap)
  }
  return pts
}

/** 由点坐标生成航点（M1 用：手画时给每个点补默认参数） */
export function toWaypoints(points: Vec2[], startId = 1, alt = 30): Waypoint[] {
  return points.map((p, i) => ({
    id: startId + i,
    x: p.x,
    y: p.y,
    alt,
    hover: 0,
    turnMode: 'coordination' as const,
  }))
}
