/**
 * lint-staged 配置文件
 * 用于在 Git 提交前对暂存区的文件运行指定的检查命令
 *
 * 主要功能：
 * 1. 只对暂存区的文件运行检查（而不是整个项目），提高效率
 * 2. 自动修复可以修复的问题
 * 3. 如果检查失败，阻止提交，确保代码质量
 *
 * 工作流程：
 * 1. 开发者执行 git commit
 * 2. husky 触发 pre-commit 钩子
 * 3. lint-staged 获取暂存区的文件
 * 4. 根据文件类型匹配对应的命令
 * 5. 运行命令（如 ESLint、Prettier）
 * 6. 将修复后的文件重新加入暂存区
 * 7. 提交代码
 *
 * 使用方法：
 * 此配置会自动被 husky 调用，无需手动执行
 */

export default {
  /**
   * TypeScript 和 JavaScript 文件处理
   * 匹配所有 .ts 和 .js 文件（不包括测试文件）
   *
   * 执行的命令：
   * 1. eslint --fix    使用 ESLint 检查并自动修复问题
   * 2. prettier --write 使用 Prettier 格式化代码
   *
   * {staged} 是一个占位符，会被替换为实际匹配的文件路径
   */
  'src/**/*.{ts,js}': [
    // ESLint 检查并自动修复
    // --fix 参数会尝试自动修复可以修复的问题
    // --max-warnings=0 将警告视为错误，确保代码质量
    'eslint --fix --max-warnings=0',

    // Prettier 格式化
    // --write 参数会直接修改文件
    // --ignore-unknown 忽略未知文件类型
    'prettier --write --ignore-unknown',
  ],

  /**
   * CSS 和 SCSS 文件处理
   * 匹配所有 .css 和 .scss 文件
   *
   * 执行的命令：
   * 1. stylelint --fix  使用 Stylelint 检查并自动修复问题
   * 2. prettier --write 使用 Prettier 格式化代码
   */
  'src/**/*.{css,scss}': [
    // Stylelint 检查并自动修复
    'stylelint --fix --max-warnings=0',

    // Prettier 格式化
    'prettier --write --ignore-unknown',
  ],

  /**
   * JSON 文件处理
   * 匹配所有 .json 文件（不包括 lock 文件）
   *
   * 执行的命令：
   * 1. prettier --write 使用 Prettier 格式化 JSON
   */
  '**/*.json': [
    // Prettier 格式化 JSON
    // 会自动排序对象键，统一格式
    'prettier --write --ignore-unknown',
  ],

  /**
   * Markdown 文件处理
   * 匹配所有 .md 文件
   *
   * 执行的命令：
   * 1. prettier --write 使用 Prettier 格式化 Markdown
   */
  '**/*.md': [
    // Prettier 格式化 Markdown
    // 会统一标题格式、列表格式等
    'prettier --write --ignore-unknown',
  ],

  /**
   * HTML 文件处理
   * 匹配所有 .html 文件
   *
   * 执行的命令：
   * 1. prettier --write 使用 Prettier 格式化 HTML
   */
  '**/*.html': [
    // Prettier 格式化 HTML
    'prettier --write --ignore-unknown',
  ],

  /**
   * YAML 文件处理
   * 匹配所有 .yml 和 .yaml 文件
   *
   * 执行的命令：
   * 1. prettier --write 使用 Prettier 格式化 YAML
   */
  '**/*.{yml,yaml}': [
    // Prettier 格式化 YAML
    'prettier --write --ignore-unknown',
  ],
};
