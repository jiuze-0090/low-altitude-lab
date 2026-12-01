/**
 * 航线规划 · 数据模型
 * ---------------------------------------------------------------------------
 * 坐标系约定（全库统一，渲染层才翻转 y）：
 *   · x 向东为正，y 向北为正（数学坐标系）
 *   · 方位角 bearing：正北为 0°，顺时针增大，归一化到 [0, 360)
 *   · 屏幕 / SVG 的 y 向下，由渲染层做 svgY = centerY - y * scale 翻转，
 *     几何库内部不出现任何屏幕坐标，避免符号混用翻图（见方案 §7 坑 1）。
 */

export interface Vec2 {
  x: number
  y: number
}

export interface LatLng {
  lat: number
  lng: number
}

export type TurnMode = 'coordination' | 'stop' | 'to_point'

/** 单个航点：坐标是相对 H 点（起飞点）的米制偏移 */
export interface Waypoint {
  id: number
  x: number
  y: number
  alt: number
  hSpeed?: number
  vSpeed?: number
  hover: number
  turnMode: TurnMode
  heading?: number
  note?: 'obstacle' | 'avoid'
}

export interface Route {
  waypoints: Waypoint[]
  globals: {
    alt: number
    hSpeed: number
    vSpeed: number
    /** 航线闭合（几何首尾相接） */
    closed: boolean
    /** 循环执行（结束后重飞），与 closed 是两个独立开关 */
    loop: boolean
    returnAlt: number
  }
  /** H 点经纬度锚，题面给定；有锚时判分不允许整体平移/旋转 */
  anchor?: LatLng
}

/**
 * 约束原语：题型引擎的输入。M1 只用到 relative / waypoint 类，
 * 其余先定义好，M4 移植题目时直接填，不改模型。
 */
export type Constraint =
  | { kind: 'bearing_dist'; from: 'H' | number; bearing: number; dist: number; to: number }
  | { kind: 'clock_angle'; from: 'H' | number; hour: number; minute?: number; dist: number; to: number }
  | { kind: 'polygon_regular'; sides: 3 | 4 | 5 | 6; side?: number; radius?: number; startBearing?: number; fill: number[] }
  | { kind: 'serpentine'; lines: number; lineLen: number; gap: number; startBearing: number; fill: number[] }
  | { kind: 'circle'; center: number; diameter: number; count: number; turnMode: 'coordination'; fill: number[] }
  | { kind: 'altitude_rule'; points: number[]; rule: string }
  | { kind: 'wind_align'; axis: 'leg' | 'edge'; legRef?: number }
  | { kind: 'geo_anchor'; point: number; lat: number; lng: number }
  | { kind: 'endpoint_behavior'; hover: number; loop: boolean }
  | { kind: 'params_global'; alt?: number; hSpeed?: number; vSpeed?: number; returnAlt?: number }

export interface RouteTask {
  id: string
  title: string
  brief: string
  given: { h: LatLng; windDir?: number; windSpeed?: number; extras?: string[] }
  constraints: Constraint[]
  timeLimitSec: number
  reference: Route
  tolerance: { dist: number; angle: number; count?: [number, number] }
}
