# Publishing checklist

The package metadata is already filled in for this repository
(`@biste-wang/dsh-session-file-cleanup` → `https://github.com/Biste-Wang/dsh-session-file-cleanup`).
What remains is creating the GitHub repository and pushing. The plugin itself works as
shipped.

## English

### 1. Package identity

These three places must always match:

| File | Field | Current value |
|---|---|---|
| `package.json` | `"name"` | `@biste-wang/dsh-session-file-cleanup` |
| `client.js` | `id:` in `window.__ModuleLoader__.load({ ... })` | `@biste-wang/dsh-session-file-cleanup` |
| `cordis.patch.yml` | the inserted row's `"name"` | `@biste-wang/dsh-session-file-cleanup` |

The npm package name must stay **lowercase** (npm rejects uppercase names), so the scope is
`@biste-wang/…` even though the GitHub owner is `Biste-Wang`. GitHub URLs, the `github:`
install shorthand, and `author` use the account's own spelling.

Changing the name also means updating the install commands in `README.md`,
`README.zh-CN.md`, and the `repository` / `homepage` / `bugs` URLs in `package.json`.

### 2. Push the repository

This repository is published at
`https://github.com/Biste-Wang/dsh-session-file-cleanup` (`main` plus tag `v1.0.0`). Re-running
it, or pushing a fork, is one command per step:

```sh
cd dsh-session-file-cleanup
git remote add origin https://github.com/Biste-Wang/dsh-session-file-cleanup.git
git push -u origin main
git tag v1.0.0 && git push --tags
```

SSH (`git@github.com:Biste-Wang/dsh-session-file-cleanup.git`) works too once a key is
registered on the account. The commit is authored by the local `user.name` / `user.email`; use
`git commit --amend --reset-author --no-edit` to re-stamp it after changing those settings.

#### When the push fails

| Symptom | Cause | Fix |
|---|---|---|
| `Failed to connect to 127.0.0.1 port …` | A global `http.proxy` names a proxy that is not running | Start that proxy, or push with `git -c http.proxy= push …` |
| `remote: Invalid username or token. Password authentication is not supported` | The stored GitHub credential expired | Clear it, then retry: `printf "protocol=https\nhost=github.com\n\n" \| git credential-manager erase`. GCM 2.1.x has no `github login` subcommand — the next push opens the browser sign-in by itself |
| `Repository not found` | The remote repository does not exist, or the token cannot see it | Create an empty repository first, or check the token's `repo` scope |
| `! [rejected] main -> main (fetch first)` | The new repository was created with a README or license file | `git pull --rebase origin main`, then push |
| `couldn't create signal pipe, Win32 error 5` | A sandboxed shell forbids the pipes git's network helper needs | Push from a normal terminal, or grant that command full file access |

### 3. Verify before announcing

```sh
npm run check        # syntax + 12 Host tests
npm run pack:check   # exactly which files npm would publish
```

Then install from a clean checkout into a throwaway profile and click through the dialog
once: list, select all / clear all, delete, and one failure case.

### 4. How users install it

- One step in the app: **Plugins → Add plugin** → `github:Biste-Wang/dsh-session-file-cleanup`
- One command (GitHub, no build step):
  `dsh plugin --profile desktop add github:Biste-Wang/dsh-session-file-cleanup`
- Local checkout: `dsh plugin --profile desktop add /path/to/dsh-session-file-cleanup`
- npm (only after step 5):
  `dsh plugin --profile desktop add @biste-wang/dsh-session-file-cleanup`
- Tarball: `npm pack` then
  `dsh plugin --profile desktop add ./biste-wang-dsh-session-file-cleanup-1.0.0.tgz`

### 5. Publish to npm (optional)

```sh
npm login
npm publish          # publishConfig.access=public is already set for the scope
```

Then update the "From npm" section in both READMEs from "after the package is published" to
a plain install line.

### 6. Releasing a new version

1. Bump `"version"` in `package.json` (SemVer).
2. Add a `CHANGELOG.md` section and move the release link at its bottom.
3. Re-run `npm run check`, reinstall, and re-test the dialog.
4. `git tag vX.Y.Z && git push --tags` (and `npm publish` if distributed there).

Keep `engines.dsh` honest: widen or narrow it only after testing the named DSH releases.

## 中文

包元数据已经按本仓库填好（`@biste-wang/dsh-session-file-cleanup` →
`https://github.com/Biste-Wang/dsh-session-file-cleanup`），剩下的只是建 GitHub 仓库并推送。
插件本身已可直接使用。

### 1. 包身份

以下三处必须始终一致：

| 文件 | 字段 | 当前值 |
|---|---|---|
| `package.json` | `"name"` | `@biste-wang/dsh-session-file-cleanup` |
| `client.js` | `window.__ModuleLoader__.load({ ... })` 里的 `id:` | `@biste-wang/dsh-session-file-cleanup` |
| `cordis.patch.yml` | 插入行的 `"name"` | `@biste-wang/dsh-session-file-cleanup` |

npm 包名必须**全小写**（npm 拒绝大写），所以作用域是 `@biste-wang/…`，而 GitHub 账号写作
`Biste-Wang`。GitHub 链接、`github:` 安装简写和 `author` 用账号本身的写法。

改名时还要同步 `README.md`、`README.zh-CN.md` 里的安装命令，以及 `package.json` 里的
`repository` / `homepage` / `bugs`。

### 2. 推送仓库

本仓库已发布在 `https://github.com/Biste-Wang/dsh-session-file-cleanup`（`main` 分支 + 标签
`v1.0.0`）。重发或推送 fork，每步一条命令：

```sh
cd dsh-session-file-cleanup
git remote add origin https://github.com/Biste-Wang/dsh-session-file-cleanup.git
git push -u origin main
git tag v1.0.0 && git push --tags
```

在账号上登记过密钥后，SSH（`git@github.com:Biste-Wang/dsh-session-file-cleanup.git`）同样可用。
提交作者取自本机 `user.name` / `user.email`；改完之后用
`git commit --amend --reset-author --no-edit` 重写作者。

#### 推送失败时

| 现象 | 原因 | 处理 |
|---|---|---|
| `Failed to connect to 127.0.0.1 port …` | 全局 `http.proxy` 指向了一个没在运行的代理 | 启动该代理，或改用 `git -c http.proxy= push …` |
| `remote: Invalid username or token. Password authentication is not supported` | 存着的 GitHub 凭据已过期 | 先清掉再重试：`printf "protocol=https\nhost=github.com\n\n" \| git credential-manager erase`。GCM 2.1.x 没有 `github login` 子命令，下一次 push 会自己弹出浏览器登录 |
| `Repository not found` | 远端仓库不存在，或 token 看不到它 | 先建空仓库，或检查 token 的 `repo` 权限 |
| `! [rejected] main -> main (fetch first)` | 新建仓库时勾了 README 或 license | 先 `git pull --rebase origin main`，再推 |
| `couldn't create signal pipe, Win32 error 5` | 沙箱 shell 禁止 git 网络辅助进程所需的管道 | 换普通终端推送，或给该命令完整文件权限 |

### 3. 发布前验证

```sh
npm run check        # 语法检查 + 12 个 Host 测试
npm run pack:check   # 查看 npm 实际会发布哪些文件
```

再把干净检出安装到一个临时 profile，亲手点一遍：列表、全选/取消全选、删除，以及一个失败场景。

### 4. 用户如何安装

- 应用内一步：**插件 → 添加插件** → `github:Biste-Wang/dsh-session-file-cleanup`
- 一条命令（GitHub，无需构建）：
  `dsh plugin --profile desktop add github:Biste-Wang/dsh-session-file-cleanup`
- 本地检出：`dsh plugin --profile desktop add /绝对/路径/dsh-session-file-cleanup`
- npm（第 5 步之后才可用）：
  `dsh plugin --profile desktop add @biste-wang/dsh-session-file-cleanup`
- Tarball：`npm pack` 后
  `dsh plugin --profile desktop add ./biste-wang-dsh-session-file-cleanup-1.0.0.tgz`

### 5. 发布到 npm（可选）

```sh
npm login
npm publish          # 该 scope 已配置 publishConfig.access=public
```

发布后把两个 README 的「从 npm 安装」从“发布之后可用”改成普通的安装行。

### 6. 发新版本

1. 按 SemVer 修改 `package.json` 的 `"version"`。
2. 在 `CHANGELOG.md` 增加一节，并更新底部的发布链接。
3. 重新跑 `npm run check`，重装并复测弹窗。
4. `git tag vX.Y.Z && git push --tags`（若也发 npm，再 `npm publish`）。

`engines.dsh` 要如实维护：只有真正测过某个 DSH 版本后，才收窄或放宽它。