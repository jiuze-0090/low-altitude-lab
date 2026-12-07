#!/usr/bin/env node
/**
 * 机构知识沉淀区 · 合规门禁（prebuild 强制）
 * ===========================================================================
 * 依据《落地规划》§5 合规红线，把广告法 / 考题版权 / 学员隐私 / 主体串味
 * 四类红线落成构建前检查。架构复用 jiuze-site/text 站的 compliance-check：
 *   · ERROR（阻断构建）：文案层（标题/摘要/栏目名/导航）出现硬红线词
 *   · WARN（只提示）  ：正文层出现，多为讲解语境，人工复核
 *   · 否定声明豁免    ：「不包过」「不承诺拿证」这类承诺"不做"的句子不算违规
 *
 * 扫描范围：src/content/knowledge/**（机构知识沉淀区内容）
 * 不扫 index.ts 索引代码本身，只扫文章数据文件（避免注释/字段名误报）。
 *
 * 用法：node scripts/compliance-check.mjs
 * 退出码：0 通过；1 有 ERROR 阻断。
 */
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs'
import { join } from 'node:path'

const CONTENT_DIR = 'src/content/knowledge'

/** 广告法第 24 条：教育培训广告禁止承诺（硬阻断） */
const AD_PROMISE = [
  '包过', '保过', '100%通过', '100%拿证', '保证拿证', '保证通过',
  '包就业', '轻松拿证', '必过', '一次通过', '不过退款', '包分配',
]
/** 广告法第 9 条：绝对化用语（硬阻断） */
const AD_ABSOLUTE = [
  '国家级', '最高级', '最好', '第一', '唯一', '最佳', '最强', '顶级',
]
/** 考题版权：整库照发信号（WARN，人工确认是改写还是照抄） */
const EXAM_COPY = [
  '原题照发', '整库导出', '题库原文', '真题原文',
]
/** 主体串味：个人站表述混入机构站（硬阻断） */
const SUBJECT_LEAK = [
  '玖泽个人站', '个人博客', 'jiuze.me', 'fly.jiuze.me', 'code.jiuze.me',
]

const ERROR_WORDS = [...AD_PROMISE, ...AD_ABSOLUTE, ...SUBJECT_LEAK]
const WARN_WORDS = [...EXAM_COPY]

/** 隐私正则：手机号 / 身份证 / "姓名+成绩"组合 */
const PRIVACY_PATTERNS = [
  { re: /1[3-9]\d{9}/g, label: '手机号' },
  { re: /\d{17}[\dXx]/g, label: '身份证号' },
]

const errors = []
const warns = []

function walk(dir, out = []) {
  if (!existsSync(dir)) return out
  for (const name of readdirSync(dir)) {
    const p = join(dir, name)
    if (statSync(p).isDirectory()) walk(p, out)
    else if (/\.(ts|tsx)$/.test(name)) out.push(p)
  }
  return out
}

/** 否定声明豁免：句中出现"不包过/不承诺/严禁/禁止"等 = 承诺不做，不是违规使用 */
const NEGATION = /不(包过|保过|承诺|保证|含|得|是|允许)|严禁|禁止|不得|拒绝|杜绝|避免|勿|别/

/**
 * 序数词豁免：「第一步/第一次/第一动作」是序数，不是广告法绝对化用语「行业第一」。
 * 仅对「第一」生效，其余绝对化词（最好/唯一/国家级…）一律不豁免。
 */
const ORDINAL_FIRST = /第[一二三四五六七八九十百]+(步|次|时|动作|阶段|条|款|点|类|部分|个环节)/

const files = walk(CONTENT_DIR)

if (files.length === 0) {
  console.log('[合规门禁] 知识沉淀区暂无内容文件，跳过。')
  process.exit(0)
}

for (const file of files) {
  const lines = readFileSync(file, 'utf8').split('\n')
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]
    const at = `${file}:${i + 1}`

    // 注释行与门禁声明本身跳过（脚本注释里会出现红线词作为说明）
    if (/^\s*(\/\/|\/\*|\*)/.test(line)) continue
    if (line.includes('compliance') || line.includes('合规')) continue

    // 否定声明豁免：承诺"不做"的句子整体跳过
    if (NEGATION.test(line)) continue

    for (const word of ERROR_WORDS) {
      // 「第一」作序数（第一步/第一动作）豁免；作绝对化宣传（行业第一）照拦
      if (word === '第一' && ORDINAL_FIRST.test(line)) continue
      if (line.includes(word)) {
        errors.push(`${at}  「${word}」  ${line.trim().slice(0, 70)}`)
      }
    }
    for (const word of WARN_WORDS) {
      if (line.includes(word)) {
        warns.push(`${at}  「${word}」  ${line.trim().slice(0, 70)}`)
      }
    }
    for (const { re, label } of PRIVACY_PATTERNS) {
      re.lastIndex = 0
      if (re.test(line)) {
        const masked = line.trim()
          .replace(/\d{17}[\dXx]/g, 'ID-REDACTED')   // 先长后短，避免身份证被手机号规则截断
          .replace(/1[3-9]\d{9}/g, 'PHONE-REDACTED')
        errors.push(`${at}  【${label}】  ${masked.slice(0, 70)}`)
      }
    }
  }
}

if (warns.length) {
  console.log('\n[合规门禁] WARN（需人工复核是否为改写转述）:')
  for (const w of warns) console.log('  ~ ' + w)
}
if (errors.length) {
  console.error('\n[合规门禁] ERROR（文案层出现红线，禁止构建）:')
  for (const e of errors) console.error('  × ' + e)
  console.error('\n处理办法：删掉承诺/绝对化用语，隐私信息脱敏，机构内容勿混入个人站表述。')
  process.exit(1)
}
console.log(`[合规门禁] 通过：扫描 ${files.length} 个内容文件，无红线。`)
