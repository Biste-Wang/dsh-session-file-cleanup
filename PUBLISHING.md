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

```sh
cd dsh-session-file-cleanup
git remote add origin git@github.com:Biste-Wang/dsh-session-file-cleanup.git
git push -u origin main
git tag v1.0.0 && git push --tags
```

The single commit already in this repository was authored as
`DSH Session File Cleanup <noreply@users.noreply.github.com>`; to publish under your own
identity before pushing:

```sh
git commit --amend --reset-author --no-edit
```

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

```sh
cd dsh-session-file-cleanup
git remote add origin git@github.com:Biste-Wang/dsh-session-file-cleanup.git
git push -u origin main
git tag v1.0.0 && git push --tags
```

仓库里那条提交的作者是 `DSH Session File Cleanup <noreply@users.noreply.github.com>`。
想用自己的身份发布，推送前执行：

```sh
git commit --amend --reset-author --no-edit
```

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