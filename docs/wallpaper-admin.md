# 内容管理台中的壁纸资源

这个站点使用 Cloudflare Pages Functions 调用 GitHub Contents API。后台登录成功后，壁纸文件和 `static/wallpapers/library.json` 会提交到 GitHub，Cloudflare Pages 继续自动构建。R2、数据库和独立服务器都不需要。

## Cloudflare Pages 环境变量

在 Pages 项目的 Settings → Variables and Secrets → Production 添加以下变量。敏感值使用加密 Secret。

| 变量 | 类型 | 内容 |
| --- | --- | --- |
| `WALLPAPER_ADMIN_PASSWORD` | Secret | 你自己设置的后台密码 |
| `WALLPAPER_SESSION_SECRET` | Secret | 随机长字符串，用于签名登录 Cookie |
| `GITHUB_TOKEN` | Secret | GitHub Fine-grained PAT，仅授予该仓库 Contents Read and write |
| `GITHUB_REPOSITORY` | Text | `zxf8/personal-tech-blog` |
| `GITHUB_BRANCH` | Text | `main` |

## GitHub Token 权限

在 GitHub 创建 Fine-grained personal access token，Repository access 只选择 `zxf8/personal-tech-blog`，Repository permissions 只开启 `Contents: Read and write`。不要把 token 写入仓库或文章。

## 使用方式

打开 `/wallpapers/admin/`，输入内容管理台密码。上传成功后会产生两次 GitHub 提交，一次提交预览文件，一次更新壁纸清单。Cloudflare Pages 构建完成后，前台壁纸库会出现新资源。

后台的“全站壁纸外观”区域可以调整透明度、亮度、模糊、暗化层、播放速度和填充方式。公开壁纸页不再提供这些设置控件，所有访客使用管理员保存的全站默认值。

前台不会出现文件上传控件。没有登录 Cookie 的请求无法调用上传和删除接口。

## 免费边界

该方案继续使用 GitHub 免费仓库和 Cloudflare Pages 免费托管。当前固定图库保留 20 张，维护脚本默认也限制为 20 张。上传文件受 Pages 单文件静态资源限制，后台设置为 24 MiB 上限。后台不使用 R2，因此不会产生 R2 按量费用。
