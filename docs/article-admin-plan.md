# 技术文章后台发布方案

## 目标

在现有 `/wallpapers/admin/` 私有后台中增加“文章管理”区域。管理员填写 Markdown 和 front matter 后，系统把原文提交到 GitHub 的 `content/posts/`，Cloudflare Pages 自动构建并发布。文章原文始终保存在 Git 仓库中，不引入服务器、数据库或付费服务。

## 内容管理台界面

- 文章列表展示标题、slug、更新时间和草稿状态
- 新建和编辑使用纯 Markdown 文本框
- 表单字段包括标题、slug、日期、标签、分类、摘要和 `draft`
- 提供“保存草稿”和“发布文章”两个明确操作
- 编辑时读取仓库中的 Markdown，保存时带上文件 SHA，避免覆盖其他修改
- 文章内容较长时先保存在浏览器本地草稿，提交按钮才创建 GitHub 提交

## API 设计

复用现有管理员 Cookie 和 `GITHUB_TOKEN`，浏览器不会接触 Token。

- `GET /api/admin/posts` 读取 `content/posts/*.md` 的目录清单
- `GET /api/admin/posts/:slug` 返回单篇 Markdown 和文件 SHA
- `POST /api/admin/posts` 创建 `content/posts/:slug.md`
- `PUT /api/admin/posts/:slug` 使用 SHA 更新文章
- `DELETE /api/admin/posts/:slug` 可选，默认建议改为草稿，避免误删原文

每次写入都会由 GitHub Contents API 创建一次提交。Cloudflare Pages 监听 `main` 分支并自动构建。

## 文件格式

文章继续使用 Hugo 原生 Markdown，示例结构如下。

```markdown
---
title: "文章标题"
date: 2026-12-29T12:00:00+08:00
tags: [Hugo, Cloudflare]
categories: [技术实践]
summary: "文章摘要"
draft: false
---

正文 Markdown
```

## 安全和免费边界

- 所有读写接口都要求管理员会话
- slug 只允许字母、数字、中文、短横线和下划线，阻止路径穿越
- 单篇 Markdown 建议限制在 300 KB 以内
- GitHub Token 只保存在 Cloudflare Pages Secret
- 草稿使用 `draft: true`，生产构建不会公开显示
- 每次发布都会触发一次 Pages 构建，适合个人博客的低频发布

## 当前实现状态

已完成文章列表、Markdown 工具栏、新建和编辑、GitHub 草稿保存、发布文章、草稿状态显示和本地未提交草稿恢复。

后续可以继续增加文章图片上传到 `static/images/posts/<slug>/`，以及发布后的构建状态查询。

