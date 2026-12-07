import { useEffect } from 'react'
import { Link, useParams } from 'react-router-dom'

import { articleBySlug, sectionLabel } from '@/content/knowledge'
import { siteMeta } from '@/content'
import PageHeader from '@/components/ui/PageHeader'
import Markdown from '@/components/formula/Markdown'
import NotFoundPage from '@/pages/NotFoundPage'
import type { KnowledgeSection } from '@/types/content'

/** 合法的栏目 id，防止 URL 参数直接进查表逻辑 */
const VALID_SECTIONS: KnowledgeSection[] = [
  'courseware', 'questions', 'practice', 'policy', 'students',
]

export default function KnowledgeArticlePage() {
  const { section, slug } = useParams()
  const valid = section && VALID_SECTIONS.includes(section as KnowledgeSection)
  const article = valid && slug ? articleBySlug(section as KnowledgeSection, slug) : null

  useEffect(() => {
    if (!article) return
    document.title = siteMeta.titleTemplate.replace('%s', article.title)
    const tag = document.querySelector('meta[name="description"]')
    if (tag) tag.setAttribute('content', article.summary)
  }, [article])

  if (!article) return <NotFoundPage />

  return (
    <div className="page-enter">
      <PageHeader
        eyebrow={`教学知识库 · ${sectionLabel(article.section)}`}
        title={article.title}
        description={article.summary}
      />

      <div className="shell py-9 sm:py-11">
        <p className="mb-6 text-xs text-ink-muted">
          <Link to="/knowledge" className="hover:text-primary">
            教学知识库
          </Link>
          <span className="mx-2">/</span>
          {sectionLabel(article.section)}
          <span className="mx-2">/</span>
          本文
        </p>

        <article className="card p-5 sm:p-7">
          <div className="mb-6 border-b border-hairline pb-4 text-2xs text-ink-muted">
            {article.author} · 首发 {article.datePublished} · 更新 {article.dateModified}
            {article.contributor && <span> · 供稿：{article.contributor}</span>}
          </div>

          <div className="prose-lab">
            <Markdown content={article.body} />
          </div>

          {article.scope.length > 0 && (
            <section className="mt-8 rounded-lg border border-hairline bg-secondary/30 p-4">
              <h2 className="text-sm font-bold text-ink">适用边界</h2>
              <ul className="mt-2 space-y-1.5">
                {article.scope.map((s) => (
                  <li key={s} className="text-xs leading-relaxed text-ink-soft">· {s}</li>
                ))}
              </ul>
            </section>
          )}

          {article.examRefs && article.examRefs.length > 0 && (
            <section className="mt-6">
              <h2 className="text-sm font-bold text-ink">对应考点题号</h2>
              <p className="mt-1 text-xs text-ink-muted">
                {article.examRefs.join(' · ')}（用于回溯考点，题面以题库为准）
              </p>
            </section>
          )}

          {article.faq.length > 0 && (
            <section className="mt-8">
              <h2 className="text-sm font-bold text-ink">常见疑问</h2>
              <dl className="mt-3 space-y-4">
                {article.faq.map((f) => (
                  <div key={f.q}>
                    <dt className="text-sm font-semibold text-ink">Q：{f.q}</dt>
                    <dd className="mt-1 text-xs leading-relaxed text-ink-soft">A：{f.a}</dd>
                  </div>
                ))}
              </dl>
            </section>
          )}

          {article.versions.length > 0 && (
            <section className="mt-8 border-t border-hairline pt-5">
              <h2 className="text-sm font-bold text-ink">版本记录</h2>
              <table className="mt-2 w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-hairline text-ink-muted">
                    <th className="py-2 pr-3">版本</th>
                    <th className="py-2 pr-3">日期</th>
                    <th className="py-2">变更</th>
                  </tr>
                </thead>
                <tbody>
                  {article.versions.map((v) => (
                    <tr key={v.tag} className="border-b border-hairline/60 align-top">
                      <td className="py-2 pr-3 text-ink">{v.tag}</td>
                      <td className="py-2 pr-3 text-ink-muted">{v.date}</td>
                      <td className="py-2 text-ink-soft">{v.note}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          )}
        </article>

        <p className="mt-6 text-xs leading-relaxed text-ink-muted">
          本站为{siteMeta.orgFull}教学服务区，内容由教研组署名。
          若发现内容错误，请通过官网渠道反馈。考试口径以民航局最新公布为准。
        </p>
      </div>
    </div>
  )
}
