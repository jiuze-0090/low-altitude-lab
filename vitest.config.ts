import { defineConfig } from 'vitest/config'

/**
 * 单元测试配置
 * ---------------------------------------------------------------------------
 * 独立于 vite.config.ts：构建期的预渲染 / sitemap / spa-fallback 插件
 * 与纯函数测试无关，测试环境用 node 即可，不需要浏览器与 React。
 */
export default defineConfig({
  test: {
    include: ['src/**/*.test.ts'],
    environment: 'node',
    // 2026-12-25 航线练习器（含 route-math 测试）移交个人站后暂无测试文件，
    // 后续新增纯函数测试时此开关继续生效
    passWithNoTests: true,
  },
})
