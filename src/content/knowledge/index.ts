/**
 * 机构知识沉淀区 · 内容入口
 * ---------------------------------------------------------------------------
 * 五栏目：courseware / questions / practice / policy / students。
 * 内容以 TS 静态数据管理，构建期导入；draft:true 的稿子不进产物、不进 sitemap。
 *
 * 合规：scripts/compliance-check.mjs 在 prebuild 扫描本目录全部 .ts（含 draft 示范稿），
 * 广告法承诺/绝对化用语、隐私、主体串味为 ERROR 阻断，考题照抄为 WARN。
 *
 * 重要：只 import 正式稿（draft:false）到站点入口。
 * 两篇 draft 示范稿留在目录供门禁扫描与写作模板参考，但不 import ——
 * 否则 draft 正文会被打进 bundle，违反"draft 不入产物"红线。
 */
import type { KnowledgeArticle, KnowledgeSection } from '@/types/content'

import { stallCauseAndRecovery } from './questions/stall-cause-and-recovery'
import { crosswindCorrectionBrief } from './practice/crosswind-correction-brief'
import { ch01UavOverview } from './courseware/ch01-uav-overview'
import { ch02SystemComposition } from './courseware/ch02-system-composition'
import { ch03FlightPrinciples } from './courseware/ch03-flight-principles'
import { ch04FlightPerformance } from './courseware/ch04-flight-performance'
import { ch05Multirotor } from './courseware/ch05-multirotor'
import { ch06TakeoffLanding } from './courseware/ch06-takeoff-landing'
import { ch07CruiseOps } from './courseware/ch07-cruise-ops'
import { ch08AviationWeather } from './courseware/ch08-aviation-weather'
import { ch09AirspaceControl } from './courseware/ch09-airspace-control'
import { ch10AirspaceManagement } from './courseware/ch10-airspace-management'
import { ch10OperatorLicense } from './courseware/ch10-operator-license'
import { ch10FlightRules } from './courseware/ch10-flight-rules'
import { ch10LawSystem } from './courseware/ch10-law-system'
import { ch10CrewDuties } from './courseware/ch10-crew-duties'
import { ch10AirworthinessRegistration } from './courseware/ch10-airworthiness-registration'
import { ch10InstructorTraining } from './courseware/ch10-instructor-training'
import { ch10GeneralAviationOps } from './courseware/ch10-general-aviation-ops'
import { ch10OpsSupervision } from './courseware/ch10-ops-supervision'
import { ch10BeijingUavRules } from './courseware/ch10-beijing-uav-rules'
import { ch10NfzNoticeA4484 } from './courseware/ch10-nfz-notice-a4484'
import { ch11FlightManual } from './courseware/ch11-flight-manual'

export const SECTIONS: Array<{ id: KnowledgeSection; label: string; desc: string }> = [
  { id: 'courseware', label: '课件库', desc: '按课程整理的课件，每页一主题，标适用机型与讲次' },
  { id: 'questions', label: '题目解读', desc: '知识点导向的讲透页，题干改写转述，不整库照发原题' },
  { id: 'practice', label: '实训与场地', desc: '训练场 SOP、操纵要点、装调检查单' },
  { id: 'policy', label: '政策与教学', desc: '新规对教学影响与考点变化通知，不写决策向内容' },
  { id: 'students', label: '学员服务', desc: '课后答疑、考前清单、补考指导（登录可见）' },
]

/** 正式稿集合（已发布，draft:false） */
export const publishedArticles: KnowledgeArticle[] = [
  ch01UavOverview,
  ch02SystemComposition,
  ch03FlightPrinciples,
  ch04FlightPerformance,
  ch05Multirotor,
  ch06TakeoffLanding,
  ch07CruiseOps,
  ch08AviationWeather,
  ch09AirspaceControl,
  ch10AirspaceManagement,
  ch10OperatorLicense,
  ch10FlightRules,
  ch10LawSystem,
  ch10CrewDuties,
  ch10AirworthinessRegistration,
  ch10InstructorTraining,
  ch10GeneralAviationOps,
  ch10OpsSupervision,
  ch10BeijingUavRules,
  ch10NfzNoticeA4484,
  ch11FlightManual,
  stallCauseAndRecovery,
  crosswindCorrectionBrief,
]

/** 栏目下的稿件 */
export function articlesInSection(section: KnowledgeSection): KnowledgeArticle[] {
  return publishedArticles.filter((a) => a.section === section)
}

/** 按 栏目/slug 定位稿件 */
export function articleBySlug(section: KnowledgeSection, slug: string): KnowledgeArticle | null {
  return publishedArticles.find((a) => a.section === section && a.slug === slug) ?? null
}

/** 栏目标签 */
export function sectionLabel(section: KnowledgeSection): string {
  return SECTIONS.find((s) => s.id === section)?.label ?? section
}
