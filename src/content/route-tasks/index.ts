/**
 * 航线规划 · 题型内容（内容驱动，与飞知助手题号对齐）
 * ---------------------------------------------------------------------------
 * M1 阶段只放 R02 一题的「题面」用于手画练习，不含参考答案与判分——
 * 答案字段（answer_summary / reference）在教练补写清单 v3 回收后再填（方案 §8）。
 * 这里绝不臆造答案：只写题面已经给出的几何约束与参数。
 *
 * 数据来源：D:/wbspace/2026-11-24-14-28-53/feizhi-data-import/questions.json
 */

export interface RouteBrief {
  id: string
  shape: string
  title: string
  /** 题面原文（structure 字段） */
  structure: string
  /** 尺寸约束（dimensions） */
  dimensions: string
  /** 高度 / 速度 / 转弯 / 停留，题面给定值 */
  params: {
    alt: number
    hSpeed: number
    vSpeed: number
    turn: string
    hold: string
    /** 是否循环执行 */
    loop: boolean
  }
  /** 教学提示：手画时的自查要点（不是答案） */
  tips: string[]
}

export const routeTasks: RouteBrief[] = [
  {
    id: 'R02',
    shape: 'triangle_right',
    title: '等腰直角三角形',
    structure: '起飞点前规划等腰直角三角形并循环执行；∠①为直角；停止转弯，停留不作要求',
    dimensions: '①②边 a1=30m；③①边 a2=30m',
    params: {
      alt: 30,
      hSpeed: 3,
      vSpeed: 1,
      turn: '停止转弯',
      hold: '不作要求',
      loop: true,
    },
    tips: [
      '①号点是直角顶点，两条 30m 直角边在它这里成 90°',
      '三条边首尾相接才算闭合——画完看画布上的闭合差读数',
      '题面只给相对关系，不给绝对方位：从哪个方向起画都算对',
    ],
  },
]

export const routeTaskById = new Map(routeTasks.map((t) => [t.id, t]))
