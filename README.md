# 交互实验室

[线上站点](https://web.kyt486.com/) · [代码与发布记录](https://github.com/kyt486/web)

这是一个纯前端交互展台。它包含 Canvas 粒子光场、自由画板、CSS 渐变、Web Audio 合成器、信号波形、计时器、搜索排序与原生界面组件。页面内容与功能均在浏览器中运行。

## 预览和维护

- index.html 定义演示区、可访问控件和组件语义。
- style.css 定义响应式布局、明暗主题和组件样式。
- motion.js 包含 3D 环面、固定时间步长的碰撞沙盒与参数波纹。动态实验离开视口时暂停逐帧更新。
- app.js 按演示区组织事件与状态。主题偏好保存在 localStorage，绘画和其他实验状态在内存中处理。
- CNAME 供 GitHub Pages 绑定域名使用。

没有构建步骤，也不用安装项目依赖。可直接打开 index.html。验证剪贴板功能时，在仓库根目录运行 python -m http.server 8000，然后访问 http://localhost:8000/。修改脚本后可用 node --check app.js 检查语法。

## 发布与域名

GitHub Pages 从 main 分支根目录发布。在仓库的 Actions 中查看 pages build and deployment。自定义域名在 Settings → Pages 管理。Cloudflare 的 web 记录为指向 kyt486.github.io 的 CNAME，模式为仅 DNS。GitHub Pages 已启用强制 HTTPS。

## 发布检查

1. 确认手机宽度下各卡片可操作，键盘可进入控件，系统减少动态效果时光场初始暂停。
2. 测试画板绘画、撤销、清空和 PNG 下载。测试渐变预览、随机配色和复制。
3. 聚焦琴键后测试键盘音符与波形切换，检查信号图、CSV 下载、计时和组件反馈。
4. 验证环面的拖拽、键盘、缩放、线框和复位；验证沙盒的加球、抛掷和暂停，并调节波纹参数。
5. 推送后确认 Pages 部署成功，线上首页、CSS 和 JavaScript 为新版本。
