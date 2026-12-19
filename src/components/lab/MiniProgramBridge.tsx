import { useEffect, useState } from 'react'
import { ArrowLeft } from 'lucide-react'

/**
 * 微信小程序 web-view 桥接层
 * ---------------------------------------------------------------------------
 * 依据《web-view实验室侧交接-2026-12-19》（小程序会话发起）：
 * · #7 URL 参数定位：小程序拼 `/points/{slug}?qid=题号&kp=考点名`（中文已
 *   encodeURIComponent，URLSearchParams 读取时自动解码，勿二次 decode）
 * · #6 JSSDK 1.3.2：微信内嵌环境注入 jweixin 脚本，提供「返回小程序继续刷题」
 *   按钮（wx.miniProgram.navigateBack）。浏览器直接打开时整条不渲染。
 *
 * 环境判定双保险：__wxjs_environment（微信注入）+ UA miniProgram 标记，
 * 再用 wx.miniProgram.getEnv 异步兜底（iOS 首帧 UA 可能缺标记）。
 *
 * 「跳去刷同类题」（navigateTo /pages/quiz/practice）暂不做：小程序侧页面
 * 路径与参数未定稿，硬编码路由上线即断链——等小程序会话给出确定路径再补。
 */

declare global {
  interface Window {
    __wxjs_environment?: string
    wx?: {
      miniProgram?: {
        navigateBack: () => void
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
  const [qid, setQid] = useState('')
  const [kp, setKp] = useState('')
  const [inMp, setInMp] = useState(false)

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    setQid(params.get('qid') ?? '')
    setKp(params.get('kp') ?? '')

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

  if (!kp && !qid && !inMp) return null

  return (
    <div className="shell mt-3">
      <div
        className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-hairline bg-primary-soft px-3.5 py-2.5 text-sm"
        aria-label="题目回溯提示"
      >
        {(kp || qid) && (
          <span className="text-primary-ink">
            这道题考的是：<strong className="font-semibold">{kp || `题号 ${qid}`}</strong>
            {kp && qid && <span className="ml-1.5 text-ink-muted">（题号 {qid}）</span>}
          </span>
        )}
        {inMp && (
          <button
            type="button"
            onClick={handleBack}
            className="inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-xs font-semibold text-white transition-opacity hover:opacity-90"
          >
            <ArrowLeft size={13} aria-hidden="true" />
            返回小程序继续刷题
          </button>
        )}
      </div>
    </div>
  )
}
