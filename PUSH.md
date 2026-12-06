# 把完整套件推送到 GitHub

远程仓库：https://github.com/feiyu-whale-05/fusion-companion

本沙箱内的 GitHub 写连接器只支持「单文件 blob 提交」，没有 git/HTTPS 凭证，
也不支持整目录批量推送。在一台已登录 GitHub 的机器上，用以下命令把本地完整镜像推上去：

```bash
# 1. 解压本套件（或在克隆目录内）
unzip fusion-companion.zip
cd fusion-companion

# 2. 初始化并关联远程（仓库已存在，不要再次 create）
git init
git add -A
git commit -m "fusion companion: DSH-centric unified core, five hosts, installer scripts"
git branch -M main
git remote add origin https://github.com/feiyu-whale-05/fusion-companion.git

# 3. 首次推送（远程已有 README/LICENSE，用 --force-with-lease 对齐本地完整树）
git push -u origin main --force-with-lease
```

若远程历史需要保留，改为先 `git pull origin main --rebase` 再 `git push`。

## 校验

```bash
node test/smoke.test.mjs          # 8 条断言全过
bash scripts/build-sums.sh        # 改动源码后重生成哈希清单
```

## 许可证提示

仓库内含 AGPL-3.0-only（memory-brain）、AGPL-3.0-or-later（dsh-mnemosyne）、
GPL-3.0-only（dsh-nexttavern）与自有许可 1.2（dsh-feiyu-mood）组件；
源码随 `vendor/` 与 `upstream/manifest.json` 保留，公开分发时遵守对应许可证。
