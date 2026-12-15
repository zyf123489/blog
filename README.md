# 朱远峰的博客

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

- 在 `src/content/blog/` 添加 Markdown。文章开头填写 `title`、`pubDate` 和 `tags`。归档里的外站地址填到 `platformLinks`，每项包含 `label` 和 `url`。
- 新动态从 `/studio/` 发布，不需要提交代码或重新部署。原团建动态和相册仍随静态首页发布。站名和自我介绍在 `src/config/site.ts` 中修改。
- 项目 Markdown 放在 `src/content/projects/`，填写 `title`、`description`、`date`、`tags` 和 `role`。`url` 和 `repo` 可以提供项目或代码链接。
- 样式在 `src/styles/blog.css`。当前的绣球花横幅来自 [冴羽的博客](https://yayujs.com/)，文件位于 `src/assets/blog/hydrangea.webp`。

## 动态发布与预览

使用 Node.js 22.19+ 或 24。在本机运行 `npm run studio`，打开 `http://127.0.0.1:8787/studio/`，可发布纯文字、表情、最多九张照片及一个链接。打开同一地址的首页并刷新查看结果。照片限 JPG、PNG、WebP，每张原图最多 25 MB。外链直达原网站。站内文章选项随博客构建更新。

这个命令仅在本机回环地址模拟站主，数据保存在 `.wrangler/`，不要把开发服务暴露到公网或部署 `worker/local.mjs`。`npm run dev` 和 `npm run preview` 不提供在线写入。运行 `npm run test:updates` 验证权限与发布边界。

## Cloudflare 上线

1. 用 `npx wrangler login` 登录，创建 D1 `atlas-updates` 和 R2 `atlas-photos`，保持桶私有，不启用公开域名或 r2.dev。复制 `wrangler.jsonc` 为本地 `wrangler.production.jsonc`，填入实际 `database_id` 和桶名，增加 `"routes": [{ "pattern": "你的域名", "custom_domain": true }]`。保留 `worker/index.mjs`、关闭 workers.dev 和预览地址的设置。
2. 在 Zero Trust 启用 [邮箱验证码](https://developers.cloudflare.com/cloudflare-one/integrations/identity-providers/one-time-pin/)，新建自托管 Access 应用，保护该域名的 `/studio` 及 `/studio/*`，仅允许站主的具体邮箱。生产配置增加 `vars`，其中 `ACCESS_TEAM` 填团队域名前缀（不含 `.cloudflareaccess.com`），`ACCESS_AUD` 填应用 Audience。不要将邮箱或凭证放在前端。不要缓存 `/studio*` 或 `/api/updates`。
3. `npm run build`，执行 `npx wrangler d1 migrations apply DB --remote -c wrangler.production.jsonc`，再执行 `npx wrangler deploy -c wrangler.production.jsonc`，最后用 `npx wrangler secret put OWNER_EMAIL -c wrangler.production.jsonc` 交互式写入站主邮箱。配置缺失时后台拒绝访问。不能只上传 `dist/`。
4. 在真实域名分别用匿名窗口、非站主及站主验证读写权限，确认没有备用地址可直达后台。站主发布后另一个浏览器刷新首页，应看到新动态和照片。
