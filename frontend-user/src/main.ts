import { App } from './core/App';

// 初始化应用
const app = new App();
app.init();

// 热更新支持
if (import.meta.hot) {
  import.meta.hot.accept();
}
