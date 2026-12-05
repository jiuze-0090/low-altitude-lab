import { useEffect } from 'react'
import { Link } from 'react-router-dom'

import { siteMeta } from '@/content'
import { SECTIONS, publishedArticles } from '@/content/knowledge'
import PageHeader from '@/components/ui/PageHeader'

/**
 * 机构知识沉淀区 · 入口 / 栏目总览
 * ---------------------------------------------------------------------------
 * K2 最小闭环：展示五栏目与已发布稿件，文章详情走 /knowledge/:section/:slug。
 * students 栏目无认证基建，暂不开放，只做占位说明。
 */
export default function KnowledgeIndexPage() {
  useEffect(() => {
    document.title = siteMeta.titleTemplate.replace('%s', '教学知识库')
    const tag = document.querySelector('meta[name="description"]')
    if (tag)
      tag.setAttribute(
        'content',
        `${siteMeta.orgFull}的教学知识沉淀区：课件、题目解读、实训要点与教学政策说明，教研组署名，标注适用范围与版本记录。`,
      )
  }, [])

  return (
    <div className="page-enter">
      <PageHeader
        eyebrow="教学知识库"
        title="机构知识沉淀区"
        description="教员的教学产出按栏目沉淀：课件、题目解读、实训要点与政策影响。每篇标注适用范围与版本记录，内容仅用于备考辅助。"
      />

      <div className="shell py-9 sm:py-11">
        <p className="mb-8 max-w-prose text-sm leading-relaxed text-ink-soft">
          本站为{`${siteMeta.orgFull}`}教学服务区，内容由教研组撰写并署名。
          与原理实验的分工：实验负责"动手验原理"，这里负责"把教学产出结构化沉淀"。
          具体考试口径以中国民用航空局及当地民航地区管理局最新公布为准。
        </p>

        <div className="grid gap-8 md:grid-cols-2">
          {SECTIONS.map((s) => {
            const articles = publishedArticles.filter((a) => a.section === s.id)
            const locked = s.id === 'students'
            return (
              <section key={s.id} className="card p-5 sm:p-6">
                <h2 className="text-base font-bold text-ink">{s.label}</h2>
                <p className="mt-1 text-xs leading-relaxed text-ink-muted">{s.desc}</p>
                {locked ? (
                  <p className="mt-4 text-xs text-ink-muted">
                    学员服务区需登录后查看，账号体系就绪后开放。
                  </p>
                ) : articles.length === 0 ? (
                  <p className="mt-4 text-xs text-ink-muted">本栏目稿件整理中。</p>
                ) : (
                  <ul className="mt-4 space-y-3">
                    {articles.map((a) => (
                      <li key={a.slug}>
                        <Link
                          to={`/knowledge/${a.section}/${a.slug}`}
                          className="block rounded-lg border border-hairline p-3 transition-colors hover:border-primary hover:bg-secondary/40"
                        >
                          <span className="block text-sm font-semibold text-ink">{a.title}</span>
                          <span className="mt-1 block text-xs leading-relaxed text-ink-muted">
                            {a.summary}
                          </span>
                          <span className="mt-2 block text-2xs text-accent-ink">
                            {a.author} · 更新 {a.dateModified}
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            )
          })}
        </div>
      </div>
    </div>
  )
}
