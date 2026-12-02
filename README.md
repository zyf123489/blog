# Atlas 博客

基于 Astro 的个人博客。首页展示短动态，文章页按年份归档，可以按标签筛选。文章标题与正文使用共享元素过渡，主题按钮支持圆形扩散，首页横幅支持鼠标跟随和触摸播放。

## 本地运行

需要 Node.js 22.12 或更新版本。在项目根目录运行：

```powershell
npm ci
npm run dev
```

用 `npm run build` 生成 `dist/`，用 `npm run preview` 预览构建结果。

| 地址 | 页面 |
| --- | --- |
| `/` | 动态首页 |
| `/blog/` | 技术文章和归档 |
| `/blog/<slug>/` | 文章正文 |
| `/about/` | 关于我 |
| `/projects/` | 项目列表 |

## 写作与配置

- 在 `src/content/blog/` 添加 Markdown。文章开头填写 `title`、`pubDate` 和 `tags`。归档里的外站地址填到 `platformLinks`，每项包含 `label` 和 `url`。可参考 `src/content/blog/astro-6-release.md`。
- 首页短动态在 `src/pages/index.astro` 的 `updates` 数组中维护。站名和自我介绍在 `src/config/site.ts` 中修改。
- 项目 Markdown 放在 `src/content/projects/`，填写 `title`、`description`、`date`、`tags` 和 `role`。`url` 和 `repo` 可以提供项目或代码链接。
- 样式在 `src/styles/blog.css`。当前的绣球花横幅来自 [冴羽的博客](https://yayujs.com/)，文件位于 `src/assets/blog/hydrangea.webp`。
