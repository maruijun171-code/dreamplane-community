# DreamPlane 管理后台配置

后台使用独立管理员密钥登录，地址为 https://guide.dreamplane.vip/admin/ 。无需启用 Cloudflare Zero Trust。

## 上线前配置

1. 在本机使用密码管理器生成 32 字节随机数，编码为 64 位小写十六进制，妥善保存为管理员登录密钥。不要使用自行编写的弱密码。Node.js 用户也可以在本机运行 `node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"` 生成。不要把密钥发到聊天或提交到仓库。
2. 在 GitHub 创建细粒度个人访问令牌，仅选择 `maruijun171-code/dreamplane-community`，授予 Contents 读写权限，设置有效期。
3. 在 Cloudflare Workers 和 Pages → dreamplane-community → 设置 → 变量和机密，为生产环境添加两个加密 Secret，分别命名为 `ADMIN_SECRET`（64 位小写十六进制随机密钥）和 `GITHUB_TOKEN`（GitHub 令牌）。
4. 将本地代码提交到 GitHub main，等待 Pages 自动部署，然后访问后台并使用管理员密钥登录。

## 使用

选择已有文章进行编辑，或点击新建文章。上传文件会将引用插入正文，发布后文件公开。图片支持 PNG、JPEG、GIF、WebP、AVIF，其他文件作为下载附件。本次最多 12 个文件，总计 10 MB。正文支持标题、列表、加粗和 HTTPS 链接，发布前可预览。

每次发布会提交到 GitHub main，Cloudflare Pages 随后自动部署。未发布内容只保存在当前页面内，离开前请先发布或自行备份。若仓库在编辑期间更新，请重新载入后重试。更换 ADMIN_SECRET 会使现有登录会话失效。