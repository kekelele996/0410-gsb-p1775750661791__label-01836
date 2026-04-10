/**
 * Prettier 配置文件
 * 用于自动格式化代码，确保团队代码风格一致
 *
 * 主要功能：
 * 1. 自动格式化代码（缩进、引号、分号等）
 * 2. 与 ESLint 配合使用，处理代码风格问题
 * 3. 支持多种文件类型（JS、TS、JSON、CSS、HTML 等）
 *
 * 使用方法：
 * - npx prettier --write .     格式化所有文件
 * - npx prettier --check .     检查文件格式（CI 使用）
 */

export default {
  // ============================================
  // 基本格式规则
  // ============================================

  /**
   * 每行最大字符数
   * 超过此长度会自动换行
   * 与 ESLint 的 max-len 保持一致
   */
  printWidth: 120,

  /**
   * 缩进宽度（空格数）
   * 使用 2 个空格缩进
   * 与 ESLint 的 indent 规则保持一致
   */
  tabWidth: 2,

  /**
   * 是否使用制表符缩进
   * false = 使用空格
   * true  = 使用制表符
   */
  useTabs: false,

  /**
   * 语句末尾是否添加分号
   * true  = 添加分号
   * false = 不添加分号
   * 与 ESLint 的 semi 规则保持一致
   */
  semi: true,

  /**
   * 使用单引号还是双引号
   * true  = 使用单引号
   * false = 使用双引号
   * 与 ESLint 的 quotes 规则保持一致
   */
  singleQuote: true,

  /**
   * 对象属性的引号规则
   * 'as-needed'    = 仅在需要时添加引号
   * 'consistent'   = 如果有一个属性需要引号，则全部添加
   * 'preserve'     = 保留原始引号
   */
  quoteProps: 'as-needed',

  /**
   * JSX 中是否使用单引号
   * true  = 使用单引号
   * false = 使用双引号
   * JSX 中通常使用双引号，与 HTML 保持一致
   */
  jsxSingleQuote: false,

  /**
   * 尾随逗号规则
   * 'es5'     = 在 ES5 有效的地方添加（对象、数组等）
   * 'none'    = 不添加尾随逗号
   * 'all'     = 在所有可能的地方添加（包括函数参数）
   * 与 ESLint 的 comma-dangle 规则保持一致
   */
  trailingComma: 'es5',

  /**
   * 对象字面量大括号内侧是否添加空格
   * true  = { foo: bar }
   * false = {foo: bar}
   * 与 ESLint 的 object-curly-spacing 规则保持一致
   */
  bracketSpacing: true,

  /**
   * 多行 HTML 元素的 '>' 放在最后一行还是单独一行
   * true  = 放在最后一行末尾
   * false = 单独放在下一行
   */
  bracketSameLine: false,

  /**
   * 箭头函数参数是否使用括号
   * 'always' = 总是使用括号 (x) => x
   * 'avoid'  = 单个参数时省略括号 x => x
   */
  arrowParens: 'always',

  // ============================================
  // 文件处理规则
  // ============================================

  /**
   * 文件范围
   * 指定 Prettier 应该格式化的文件范围
   */
  rangeStart: 0,
  rangeEnd: Infinity,

  /**
   * 解析器
   * 根据文件扩展名自动选择
   * 可以针对特定文件类型指定解析器
   */
  // parser: 'typescript',

  /**
   * 文件路径
   * 用于推断使用哪个解析器
   */
  // filepath: '',

  /**
   * 是否格式化文件中嵌入的代码
   * true  = 格式化嵌入代码
   * false = 忽略嵌入代码
   */
  embeddedLanguageFormatting: 'auto',

  // ============================================
  // 换行规则
  // ============================================

  /**
   * 换行符类型
   * 'lf'    = 仅换行 (\n)，Linux/Mac 风格
   * 'crlf'  = 回车换行 (\r\n)，Windows 风格
   * 'cr'    = 仅回车 (\r)，经典 Mac 风格
   * 'auto'  = 保持现有换行符
   * 推荐使用 'lf'，与 Git 默认行为一致
   */
  endOfLine: 'lf',

  /**
   * HTML 空白敏感度
   * 'css'       = 遵循 CSS 显示属性（默认值）
   * 'strict'    = 所有标签周围的空白都敏感
   * 'ignore'    = 所有标签周围的空白都不敏感
   */
  htmlWhitespaceSensitivity: 'css',

  /**
   * 是否插入 Pragma（特殊注释标记）
   * 用于标记文件是否由 Prettier 格式化
   * 只在文件顶部有 @prettier 或 @format 注释时才格式化
   */
  insertPragma: false,

  /**
   * 是否要求文件顶部有 Pragma 注释才格式化
   * 与 insertPragma 配合使用
   */
  requirePragma: false,

  /**
   *  proseWrap: 散文换行规则（用于 Markdown 等）
   * 'always'   = 超过 printWidth 时换行
   * 'never'    = 不换行
   * 'preserve' = 保持原样
   */
  proseWrap: 'preserve',

  /**
   * Vue 文件中 <script> 和 <style> 标签的缩进
   * false = 不缩进（与标签对齐）
   * true  = 缩进一级
   */
  vueIndentScriptAndStyle: false,

  // ============================================
  // 插件配置
  // ============================================

  /**
   * 使用的插件列表
   * 可以添加额外的 Prettier 插件
   * 例如：'prettier-plugin-organize-imports' 用于自动排序导入
   */
  plugins: [],

  /**
   * 覆盖特定文件类型的配置
   * 可以为不同文件类型指定不同的规则
   */
  overrides: [
    // JSON 文件配置
    {
      files: '*.json',
      options: {
        // JSON 使用 2 个空格缩进
        tabWidth: 2,
        // JSON 不使用尾随逗号（JSON 规范不允许）
        trailingComma: 'none',
      },
    },
    // Markdown 文件配置
    {
      files: '*.md',
      options: {
        // Markdown 使用 80 字符宽度（更易读）
        printWidth: 80,
        // Markdown 使用 2 个空格缩进
        tabWidth: 2,
        // Markdown  proseWrap 设置为 always
        proseWrap: 'always',
      },
    },
    // YAML 文件配置
    {
      files: '*.yml',
      options: {
        // YAML 使用 2 个空格缩进
        tabWidth: 2,
      },
    },
  ],
};
