import { describe, expect, it } from 'vitest'

import {
  bearingToVec,
  circlePoints,
  clockToBearing,
  closePolygonCheck,
  distance,
  latlngToMeters,
  metersToLatLng,
  mirrorRoute,
  normalizeAngle,
  polarAdd,
  regularPolygon,
  reverseRoute,
  rotateRoute,
  serpentinePoints,
  toWaypoints,
  translateRoute,
  vecToBearing,
  vertexBearing,
  windToHeading,
} from './index'
import type { Route } from './index'

const near = (a: number, b: number, tol = 1e-6) => expect(Math.abs(a - b)).toBeLessThan(tol)

function makeRoute(points: Array<{ x: number; y: number }>): Route {
  return {
    waypoints: toWaypoints(points),
    globals: { alt: 30, hSpeed: 3, vSpeed: 1, closed: true, loop: true, returnAlt: 30 },
  }
}

describe('角度与方位基础', () => {
  it('normalizeAngle 处理负数与超一圈', () => {
    expect(normalizeAngle(-90)).toBe(270)
    expect(normalizeAngle(450)).toBe(90)
    near(normalizeAngle(360), 0) // 360 % 360 = 0
  })

  it('bearingToVec 北零顺时针：0 北 / 90 东 / 180 南 / 270 西', () => {
    const n = bearingToVec(0, 10)
    near(n.x, 0)
    near(n.y, 10)
    const e = bearingToVec(90, 10)
    near(e.x, 10)
    near(e.y, 0)
    near(bearingToVec(180, 10).y, -10)
    near(bearingToVec(270, 10).x, -10)
  })

  it('vecToBearing 与 bearingToVec 往返一致（各象限）', () => {
    for (const b of [0, 37, 90, 145, 180, 233, 270, 335]) {
      const v = bearingToVec(b, 42)
      near(vecToBearing(v.x, v.y), b, 1e-9)
    }
  })

  it('polarAdd 从基准点按方位距离推点', () => {
    const p = polarAdd({ x: 5, y: -3 }, 90, 20)
    near(p.x, 25)
    near(p.y, -3)
  })

  it('vertexBearing 顺加逆减并归一化', () => {
    expect(vertexBearing(10, 30, 1)).toBe(40)
    expect(vertexBearing(10, 30, -1)).toBe(340)
    expect(vertexBearing(350, 30, 1)).toBe(20)
  })

  it('clockToBearing 时钟夹角：时×30 + 分×0.5', () => {
    expect(clockToBearing(3)).toBe(90)
    expect(clockToBearing(6)).toBe(180)
    expect(clockToBearing(3, 30)).toBe(105)
    expect(clockToBearing(12)).toBe(0)
  })

  it('windToHeading 逆风=来向、顺风=来向+180', () => {
    expect(windToHeading(30, 'upwind')).toBe(30)
    expect(windToHeading(30, 'downwind')).toBe(210)
    expect(windToHeading(200, 'downwind')).toBe(20)
  })
})

describe('闭合检测（判分与自查的唯一口径）', () => {
  it('正闭合：首尾重合', () => {
    const pts = [
      { x: 0, y: 0 },
      { x: 30, y: 0 },
      { x: 30, y: 30 },
      { x: 0, y: 0 },
    ]
    const c = closePolygonCheck(pts)
    near(c.gap, 0)
    expect(c.closed).toBe(true)
  })

  it('R05 五边形固定用例：∠②=90°，①②及②③边 30m，故意错设 42.42m 闭合不上', () => {
    // ①② 沿东 30m，②→③ 转 90° 沿北 30m；后面两点收尾
    const good = [
      { x: 0, y: 0 },
      { x: 30, y: 0 },
      { x: 30, y: 30 },
      { x: 15, y: 45 },
      { x: 0, y: 30 },
      { x: 0, y: 0 },
    ]
    expect(closePolygonCheck(good).closed).toBe(true)
    // 经典错例：末点没回到原点 (0,0)，停在了 (30,30) → 闭合差 √(30²+30²)≈42.43m（方案里的 42.42m 错例）
    const wrong = good.slice(0, -1).concat([{ x: 30, y: 30 }])
    const c = closePolygonCheck(wrong)
    near(c.gap, Math.hypot(30, 30))
    expect(c.closed).toBe(false)
  })

  it('不足两点视为闭合，不误报', () => {
    const c = closePolygonCheck([{ x: 1, y: 2 }])
    expect(c.closed).toBe(true)
    near(c.gap, 0)
  })

  it('容差可配置：1.5m 差在容差内算闭合', () => {
    const pts = [
      { x: 0, y: 0 },
      { x: 10, y: 0 },
      { x: 1.5, y: 0 },
    ]
    expect(closePolygonCheck(pts, 2).closed).toBe(true)
    expect(closePolygonCheck(pts, 1).closed).toBe(false)
  })
})

describe('整体变换（旋转中心自定义）', () => {
  const route = makeRoute([
    { x: 0, y: 0 },
    { x: 30, y: 0 },
    { x: 30, y: 30 },
  ])

  it('translateRoute 平移', () => {
    const r = translateRoute(route, 100, -50)
    expect(r.waypoints[0]).toMatchObject({ x: 100, y: -50 })
    expect(r.waypoints[2]).toMatchObject({ x: 130, y: -20 })
  })

  it('rotateRoute 绕自定义中心顺时针 90°', () => {
    const r = rotateRoute(route, { x: 0, y: 0 }, 90)
    // 顺时针 90°（x东+y北系下）：(30,0)→(0,-30)；(30,30)→(30,-30)
    near(r.waypoints[1].x, 0)
    near(r.waypoints[1].y, -30)
    near(r.waypoints[2].x, 30)
    near(r.waypoints[2].y, -30)
  })

  it('mirrorRoute 沿 x / y 轴翻转', () => {
    near(mirrorRoute(route, 'x').waypoints[1].x, -30)
    near(mirrorRoute(route, 'y').waypoints[2].y, -30)
  })

  it('reverseRoute 倒序但保留原编号（编号口径坑）', () => {
    const r = reverseRoute(route)
    expect(r.waypoints.map((p) => p.id)).toEqual([3, 2, 1])
  })

  it('distance 两点距离', () => {
    near(distance({ x: 0, y: 0 }, { x: 3, y: 4 }), 5)
  })
})

describe('几何模板', () => {
  it('regularPolygon 等边三角形：R01 边长 30m，外接圆半径 = 30/√3', () => {
    const radius = 30 / Math.sqrt(3)
    const pts = regularPolygon(3, radius, 0)
    expect(pts).toHaveLength(3)
    near(distance(pts[0], pts[1]), 30, 1e-9)
    near(distance(pts[1], pts[2]), 30, 1e-9)
    near(distance(pts[2], pts[0]), 30, 1e-9)
  })

  it('R08 闭合圆：直径 30m、10 航点，全点距圆心 15m', () => {
    const pts = circlePoints({ x: 0, y: 0 }, 30, 10)
    expect(pts).toHaveLength(10)
    pts.forEach((p) => near(Math.hypot(p.x, p.y), 15, 1e-9))
    // 均分：相邻点方位差 36°
    near(vecToBearing(pts[1].x, pts[1].y) - vecToBearing(pts[0].x, pts[0].y), 36, 1e-9)
  })

  it('serpentinePoints 弓字扫描：R04 线数 3、长 30、间隔 10', () => {
    const pts = serpentinePoints(3, 30, 10, 0)
    expect(pts).toHaveLength(3)
    // 第 1 条朝北到 (0,30)；第 2 条转向南到 (10,0)；第 3 条朝北到 (20,30)
    near(pts[0].y, 30)
    near(pts[1].y, 0)
    near(pts[1].x, 10)
    near(pts[2].y, 30)
    near(pts[2].x, 20)
  })
})

describe('经纬度换算（考试尺度 <0.5m）', () => {
  it('latlngToMeters / metersToLatLng 往返一致', () => {
    const origin = { lat: 36.7, lng: 118.1 }
    const target = { lat: 36.7009, lng: 118.1012 }
    const m = latlngToMeters(origin, target)
    const back = metersToLatLng(origin, m)
    near(back.lat, target.lat, 1e-12)
    near(back.lng, target.lng, 1e-12)
    // 1e-5° ≈ 1.11m 量级
    const oneE5 = latlngToMeters(origin, { lat: origin.lat + 1e-5, lng: origin.lng })
    near(oneE5.y, 1.11, 0.02)
  })
})
