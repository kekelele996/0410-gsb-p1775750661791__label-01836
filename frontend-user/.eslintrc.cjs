/*
 * ESLint 配置文件
 * ESLint 是一个代码检查工具，用于识别和报告 JavaScript/TypeScript 代码中的问题
 * 配置参考：https://eslint.org/docs/latest/use/configure/
 */
module.exports = {
  // 指定环境，定义预定义的全局变量
  env: {
    browser: true, // 浏览器环境中的全局变量
    es2021: true, // 支持 ES2021 语法
    node: true, // Node.js 全局变量和 Node.js 作用域
  },
  // 扩展配置集合，继承已有的规则
  extends: [
    'eslint:recommended', // ESLint 内置的推荐规则
    'plugin:@typescript-eslint/recommended', // TypeScript ESLint 推荐规则
    'plugin:prettier/recommended', // 集成 Prettier，关闭冲突规则
  ],
  // 指定解析器，用于解析 TypeScript
  parser: '@typescript-eslint/parser',
  // 解析器配置
  parserOptions: {
    ecmaVersion: 'latest', // 支持最新 ECMAScript 语法
    sourceType: 'module', // ECMAScript 模块
  },
  // 使用的插件
  plugins: [
    '@typescript-eslint', // TypeScript ESLint 插件，提供 TS 相关检查规则
  ],
  // 自定义规则配置
  rules: {
    // ===== 代码质量规则 (默认全部 warn，不阻塞流程) =====
    'no-console': 'warn',           // 禁止使用 console，警告级别
    'no-debugger': 'warn',          // 禁止使用 debugger，警告级别
    'no-unused-vars': 'off',        // 关闭基础规则，使用 TypeScript 版本的规则
    '@typescript-eslint/no-unused-vars': ['warn', { argsIgnorePattern: '^_' }],  // 未使用变量警告
    '@typescript-eslint/no-explicit-any': 'warn',  // any 类型警告
    '@typescript-eslint/explicit-function-return-type': 'off',
    '@typescript-eslint/no-non-null-assertion': 'warn',
    '@typescript-eslint/explicit-module-boundary-types': 'off',
    'no-case-declarations': 'warn', // case 中的声明改为警告
    
    // ===== 代码风格规则 =====
    'no-multiple-empty-lines': ['warn', { max: 2 }],
    'no-trailing-spaces': 'warn',
    'prefer-const': 'warn',
    'no-var': 'warn',               // var 改为警告
    'object-shorthand': 'warn',
    'prefer-arrow-callback': 'warn',
  },
  // 忽略检查的文件/目录
  ignorePatterns: [
    'dist', // 构建输出目录
    'node_modules', // 依赖目录
    '*.config.*', // 各种配置文件
  ],
};
