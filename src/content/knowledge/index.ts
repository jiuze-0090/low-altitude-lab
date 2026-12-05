/**
 * 机构知识沉淀区 · 内容入口
 * ---------------------------------------------------------------------------
 * 五栏目：courseware / questions / practice / policy / students。
 * 内容以 TS 静态数据管理，构建期导入；draft:true 的稿子不进产物、不进 sitemap。
 *
 * 合规：scripts/compliance-check.mjs 在 prebuild 扫描本目录，
 * 广告法承诺/绝对化用语、隐私、主体串味为 ERROR 阻断，考题照抄为 WARN。
 *
 * K1 阶段只建骨架（2 篇 draft 示范稿），路由与预渲染接入在 K2。
 */
import type { KnowledgeArticle, KnowledgeSection } from '@/types/content'

import { cgToStallRecovery } from './questions/cg-to-stall-recovery'
import { takeoffCrosswindBrief } from './practice/takeoff-crosswind'

export const SECTIONS: Array<{ id: KnowledgeSection; label: string; desc: string }> = [
  { id: 'courseware', label: '课件库', desc: '按课程整理的课件，每页一主题，标适用机型与讲次' },
  { id: 'questions', label: '题目解读', desc: '知识点导向的讲透页，题干改写转述，不整库照发原题' },
  { id: 'practice', label: '实训与场地', desc: '训练场 SOP、操纵要点、装调检查单' },
  { id: 'policy', label: '政策与教学', desc: '新规对教学/考试安排的影响，不写决策向内容' },
  { id: 'students', label: '学员服务', desc: '课后答疑、考前清单、补考指导（登录可见）' },
]

/** 全部稿件（含 draft，供管理视图用） */
export const allArticles: KnowledgeArticle[] = [
  cgToStallRecovery,
  takeoffCrosswindBrief,
]

/** 已发布稿件：非 draft，K2 路由与预渲染只认这个集合 */
export const publishedArticles: KnowledgeArticle[] = allArticles.filter((a) => !a.draft)

/** 栏目下的已发布稿件 */
export function articlesInSection(section: KnowledgeSection): KnowledgeArticle[] {
  return publishedArticles.filter((a) => a.section === section)
}

/** 按 slug 找已发布稿件 */
export function articleBySlug(section: KnowledgeSection, slug: string): KnowledgeArticle | null {
  return publishedArticles.find((a) => a.section === section && a.slug === slug) ?? null
}
