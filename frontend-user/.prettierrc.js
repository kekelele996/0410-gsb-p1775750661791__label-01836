export default {
  // 一行代码的最大字符数，超过会换行
  printWidth: 100,

  // 缩进级别，每个缩进使用 2 个空格
  tabWidth: 2,

  // 是否使用 tab 进行缩进（false = 使用空格）
  useTabs: false,

  // 是否在语句末尾添加分号
  // true = 始终添加分号
  semi: true,

  // 是否使用单引号
  // true = 字符串使用单引号（JSX 不受此选项影响）
  singleQuote: true,

  // JSX 中是否使用单引号
  jsxSingleQuote: false,

  // 尾随逗号的使用方式
  // "es5" = 在 ES5 支持的地方添加尾随逗号（对象、数组等）
  // "none" = 不添加尾随逗号
  // "all" = 尽可能在所有地方添加尾随逗号（包括函数参数）
  trailingComma: 'es5',

  // 对象字面量的大括号内侧是否添加空格
  // true = { foo: bar }
  // false = {foo: bar}
  bracketSpacing: true,

  // 多行 JSX 元素的 > 符号是否与最后一行属性在同一行
  bracketSameLine: false,

  // 箭头函数参数是否始终使用括号
  // "always" = 始终使用括号：(x) => x
  // "avoid" = 只有一个参数时不使用括号：x => x
  arrowParens: 'always',

  // 是否需要文件头部有特殊注释才格式化文件
  requirePragma: false,

  // 是否在格式化后插入 @format 注释
  insertPragma: false,

  //  markdown 文件的换行处理
  // "preserve" = 保持原样
  // "always" = 超出 printWidth 换行
  // "never" = 不换行
  proseWrap: 'preserve',

  // HTML 文件的空格敏感度
  // "css" = 遵循 CSS display 属性的默认值
  // "strict" = 所有标签周围的空格都很重要
  // "ignore" = 所有标签周围的空格都不重要
  htmlWhitespaceSensitivity: 'css',

  // 是否缩进 Vue 文件中的 <script> 和 <style> 标签
  vueIndentScriptAndStyle: false,

  // 行尾结束符
  // "lf" = 仅换行符（\n）- Linux/macOS
  // "crlf" = 回车符 + 换行符（\r\n）- Windows
  // "cr" = 仅回车符
  // "auto" = 保持文件原有行尾
  endOfLine: 'lf',

  // 是否格式化嵌入在文件中的其他语言代码
  embeddedLanguageFormatting: 'auto',

  // 是否强制将每个属性单独占一行
  singleAttributePerLine: false,
};
