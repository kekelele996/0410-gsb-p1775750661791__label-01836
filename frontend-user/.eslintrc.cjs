module.exports = {
  // 根配置文件，ESLint 不会向上查找其他配置文件
  root: true,

  // 指定环境，预定义全局变量
  env: {
    browser: true, // 浏览器全局变量
    es2021: true, // ES2021 全局变量
    node: true, // Node.js 全局变量
  },

  // 指定解析器，用于解析 TypeScript
  parser: '@typescript-eslint/parser',

  // 解析器配置
  parserOptions: {
    ecmaVersion: 'latest', // 使用最新 ECMAScript 版本
    sourceType: 'module', // 代码是 ECMAScript 模块
    ecmaFeatures: {
      jsx: true, // 启用 JSX
    },
  },

  // 插件
  plugins: [
    '@typescript-eslint', // TypeScript 相关规则
    'prettier', // Prettier 插件，将格式化问题作为 ESLint 错误报告
  ],

  // 继承的规则集
  extends: [
    'eslint:recommended', // ESLint 官方推荐规则
    'plugin:@typescript-eslint/recommended', // TypeScript 推荐规则
    'plugin:prettier/recommended', // Prettier 推荐规则，禁用与 Prettier 冲突的 ESLint 规则
  ],

  // 自定义规则配置
  rules: {
    // ============================================
    // 代码质量规则
    // ============================================

    // 禁止使用 var，建议使用 const 或 let
    'no-var': 'error',

    // 要求使用 const 声明不会被修改的变量
    'prefer-const': 'error',

    // 禁止未使用的变量（忽略函数参数中未使用的）
    'no-unused-vars': 'off', // 关闭基础规则，使用 TypeScript 版本
    '@typescript-eslint/no-unused-vars': [
      'error',
      {
        argsIgnorePattern: '^_', // 忽略以 _ 开头的参数
        varsIgnorePattern: '^_', // 忽略以 _ 开头的变量
      },
    ],

    // 禁止空函数（允许空的箭头函数）
    'no-empty-function': 'off',
    '@typescript-eslint/no-empty-function': [
      'error',
      {
        allow: ['arrowFunctions'],
      },
    ],

    // 禁止隐式的 any 类型
    '@typescript-eslint/no-explicit-any': 'warn', // 警告级别，可根据项目情况调整

    // 禁止使用 @ts-ignore
    '@typescript-eslint/ban-ts-comment': [
      'error',
      {
        'ts-expect-error': 'allow-with-description',
        'ts-ignore': true,
        'ts-nocheck': true,
        'ts-check': false,
      },
    ],

    // ============================================
    // 代码风格规则（主要由 Prettier 处理，以下是补充）
    // ============================================

    // 强制使用 === 和 !== 代替 == 和 !=
    eqeqeq: ['error', 'always'],

    // 禁止控制台输出（构建时可移除，开发时允许）
    'no-console': process.env.NODE_ENV === 'production' ? 'warn' : 'off',

    // 禁止 debugger（生产环境报错）
    'no-debugger': process.env.NODE_ENV === 'production' ? 'error' : 'off',

    // ============================================
    // Prettier 规则 - 与 Prettier 配置保持一致
    // ============================================
    'prettier/prettier': 'error',
  },
};
