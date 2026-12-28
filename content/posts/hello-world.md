---
title: "你好，世界"
date: 2026-01-01T09:00:00+08:00
tags: ["Hugo", "博客"]
categories: ["随笔"]
draft: false
comments: true
---

这是我的第一篇技术博客文章。以后会在这里记录可复用的技术实践、排错过程和学习笔记。

## 我为什么写博客

- 把解决问题的过程沉淀成文档
- 让未来的自己更快找到答案
- 和社区分享可复用的经验

## 一个代码示例

下面是一段 Go 代码：

```go
package main

import "fmt"

func main() {
    fmt.Println("Hello, world!")
}
```

发布新文章时，复制本文件，修改 front matter，然后提交并推送：

```bash
hugo new content/posts/my-first-post.md
git add content/posts/my-first-post.md
git commit -m "docs: publish my first post"
git push origin main
```

