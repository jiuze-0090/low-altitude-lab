import { useEffect, useState } from 'react'
import { ArrowLeft, PenSquare } from 'lucide-react'

/**
 * 微信小程序 web-view 桥接层
 * ---------------------------------------------------------------------------
 * 依据《web-view实验室侧交接-2026-12-19》及小程序侧第二轮回执（参数约定定稿）：
 * · #7 URL 参数定位：小程序拼 `/points/{slug}?qid=&kp=&cat=&subj=`（四值均已
 *   encodeURIComponent，URLSearchParams 读取时自动解码，勿二次 decode）。
 *   qid 是库内 id 对学员无意义——只作不透明标识，页面不展示数字。
 * · #6 JSSDK 1.3.2：微信内嵌环境注入 jweixin 脚本；「返回错题本」用
 *   navigateBack()，「刷同类题」用 redirectTo()（替换原理页，页面栈不留网页页）。
 *   浏览器直接打开时整条不渲染。
 *
 * 硬约束（小程序侧第二轮 §二）：
 * 1. cat/subj 任一缺失 → 「刷同类题」按钮不渲染（空 category= 等于全库抽题）
 * 2. 不传 focusId / bank / order
 * 3. 跳刷题页用 redirectTo，不用 navigateTo
 *
 * 环境判定双保险：__wxjs_environment（微信注入）+ UA miniProgram 标记，
 * 再用 wx.miniProgram.getEnv 异步兜底（iOS 首帧 UA 可能缺标记）。
 */

declare global {
  interface Window {
    __wxjs_environment?: string
    wx?: {
      miniProgram?: {
        navigateBack: () => void
        redirectTo: (opts: { url: string }) => void
        getEnv?: (cb: (res: { miniprogram: boolean }) => void) => void
      }
    }
  }
}

function isWechatBrowser(): boolean {
  return /MicroMessenger/i.test(navigator.userAgent)
}

function isInMiniProgram(): boolean {
  if (window.__wxjs_environment === 'miniprogram') return true
  return /miniProgram/i.test(navigator.userAgent)
}

export default function MiniProgramBridge() {
  const [kp, setKp] = useState('')
  const [cat, setCat] = useState('')
  const [subj, setSubj] = useState('')
  const [inMp, setInMp] = useState(false)

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    setKp(params.get('kp') ?? '')
    setCat(params.get('cat') ?? '')
    setSubj(params.get('subj') ?? '')

    if (isInMiniProgram()) setInMp(true)
    if (!isWechatBrowser()) return

    // 注入 jweixin 1.3.2（仅微信环境；重复挂载去重）
    if (document.querySelector('script[data-jweixin]')) return
    const s = document.createElement('script')
    s.src = 'https://res.wx.qq.com/open/js/jweixin-1.3.2.js'
    s.async = true
    s.dataset.jweixin = '1'
    s.onload = () => {
      window.wx?.miniProgram?.getEnv?.((res) => {
        if (res.miniprogram) setInMp(true)
      })
    }
    s.onerror = () => {
      // 脚本加载失败不阻断页面；环境已由 UA 判定过，按钮点击时再提示
    }
    document.head.appendChild(s)
  }, [])

  const handleBack = () => {
    if (window.wx?.miniProgram) {
      window.wx.miniProgram.navigateBack()
    }
    // JSSDK 尚未就绪时静默不响应，避免 web-view 内跳出报错页
  }

  const handlePractice = () => {
    if (!window.wx?.miniProgram || !cat || !subj || !kp) return
    const url =
      '/pages/quiz/practice' +
      '?category=' + encodeURIComponent(cat) +
      '&subject=' + encodeURIComponent(subj) +
      '&knowledgePoint=' + encodeURIComponent(kp) +
      '&mode=layered'
    window.wx.miniProgram.redirectTo({ url })
  }

  const canPractice = Boolean(cat && subj && kp)
  if (!kp && !inMp) return null

  return (
    <div className="shell mt-3">
      <div
        className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-hairline bg-primary-soft px-3.5 py-2.5 text-sm"
        aria-label="题目回溯提示"
      >
        {kp && (
          <span className="text-primary-ink">
            这道题考的是：<strong className="font-semibold">{kp}</strong>
          </span>
        )}
        {inMp && (
          <span className="flex flex-wrap items-center gap-2">
            {canPractice && (
              <button
                type="button"
                onClick={handlePractice}
                className="inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-xs font-semibold text-white transition-opacity hover:opacity-90"
              >
                <PenSquare size={13} aria-hidden="true" />
                刷同类题
              </button>
            )}
            <button
              type="button"
              onClick={handleBack}
              className="inline-flex items-center gap-1.5 rounded-md border border-primary bg-transparent px-3 py-1.5 text-xs font-semibold text-primary-ink transition-colors hover:bg-primary-soft"
            >
              <ArrowLeft size={13} aria-hidden="true" />
              返回错题本
            </button>
          </span>
        )}
      </div>
    </div>
  )
}
