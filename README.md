# 知遥的小屋 V1.3

一个中文私人小屋。可以收藏写真与脸部参考图，编辑知遥的角色设定，记录衣物、搭配灵感和日常记忆。手机和电脑都可以使用，首页的小龙能点按互动。

照片、文字、分类和收藏保存在当前浏览器的 IndexedDB。页面没有账号、远程同步、统计脚本或付费 API。上传按钮会将所选图片的原始文件写入浏览器。主题选择保存在同一浏览器。

## 第一次在电脑上运行

1. 打开本仓库，在 **Code → Download ZIP** 下载项目，然后解压到容易找到的文件夹。如果你使用 Git，也可以运行 `git clone https://github.com/Ra1nesy/zhiyao-home.git`，私有仓库需要先登录并获得访问权限。
2. 安装 [Node.js 官网](https://nodejs.org/) 的 LTS 版本，最低版本为 22.13。使用默认安装选项即可。
3. 在解压后的项目文件夹里打开终端。Windows 可在文件夹空白处右键，选择「在终端中打开」。macOS 可在终端中键入 `cd `，把文件夹拖进终端，再按回车。
4. 逐行输入下面的命令，每输入一行按一次回车。已有依赖的情况下，下次打开只需运行第二条。

   ```sh
   npm ci
   npm run dev
   ```

5. 打开终端显示的网址，通常是 [http://localhost:5173](http://localhost:5173)。使用期间保持终端窗口打开。退出时按 `Ctrl+C`。

如果终端提示找不到 `npm`，重新打开终端并运行 `node -v` 检查 Node.js 是否安装成功。如果端口被占用，请使用终端实际显示的网址。尽量固定使用同一网址，以免打开一套独立的小屋数据。

## 在小屋里做什么

- **写真相册**与**脸部参考**各有独立图库。可一次选择多张图片，填写分类，用爱心收藏并按分类筛选。点击缩略图后可打开或下载原图。支持 JPG、PNG、WebP、GIF、AVIF、BMP。iPhone 的 HEIC 照片可以先转为 JPG。
- **角色档案**预设女朋友、妈妈系、年上姐姐、女王四张卡，点铅笔就能修改名称和设定。
- **穿搭衣柜**可以填写服装、搭配创意和图文备注。可用「服装」「搭配创意」等自定义分类区分。
- **记忆手账**支持新增、编辑、删除，可搜索标题、正文或分类。
- 手机底部、桌面顶部的胶囊导航可以切换首页、相册、手账与我的。「我的」下有独立的昵称、主题和小龙设置。首页昵称默认为「阿轩」。系统开启「减少动态效果」后，小龙和导航停止自动动画。

## 如何备份或换设备

在原设备打开 **数据备份 → 导出 JSON**，将下载的文件存放在可信的位置。备份包含私人照片的原始内容和完整文字，请把它当作私人文件保管。

在新设备打开小屋，进入 **数据备份 → 选择备份文件**，选中刚才下载的 JSON 并确认导入。导入会合并数据，编号相同的记录会使用备份中的版本。原有的其他记录会保留。若不确定目标浏览器里已有的内容是否要保留，请先在那里再导出一份备份。

每个浏览器、设备和网站地址有各自的存储。清理浏览器站点数据、使用无痕模式、更换端口或域名都可能影响数据访问。浏览器的储存配额也因设备而异，上传大量原图后请定期备份。本项目没有锁屏或备份加密功能，同一设备上能使用相同浏览器配置的人可能看到内容。

## 用安卓手机部署到 Vercel Hobby

本项目可以从个人 GitHub 账号下的私有仓库部署到 Vercel Hobby，供个人非商业使用。保持仓库为 Private 即可。Hobby 对 GitHub 组织下的私有仓库有限制。 [Vercel Hobby 说明](https://vercel.com/docs/plans/hobby) · [私有仓库规则](https://vercel.com/docs/git#deploying-private-git-repositories)

1. **登录 GitHub。** 用安卓 Chrome 登录拥有仓库的 `Ra1nesy`，确认能打开 [zhiyao-home 仓库](https://github.com/Ra1nesy/zhiyao-home)。遇到页面显示不全时，点 Chrome 右上角「⋮」并勾选「桌面版网站」。
2. **登录 Vercel。** 打开 [Vercel 登录页](https://vercel.com/login)，选择 **Continue with GitHub**。第一次使用时选择 **Hobby**（个人使用），然后切换到自己的 Hobby 工作区。如果已有 Vercel 账号，可在 **Account Settings → Login Connections** 关联同一个 GitHub 账号。
3. **只授权这个仓库。** 进入 [Vercel 新建项目页](https://vercel.com/new)。在 **Import Git Repository** 里选择 GitHub。如果还未安装集成，点 **Install** 或 **Configure GitHub App**，选 `Ra1nesy` 账号，再选 **Only select repositories → zhiyao-home → Install / Save**。如果以前装过但列表找不到仓库，点 **Adjust GitHub App Permissions**，把它加入授权范围后返回刷新。 [Vercel 的 GitHub 授权说明](https://vercel.com/docs/git/vercel-for-github#why-cant-i-find-my-github-repository-in-vercel)
4. **导入并核对构建设置。** 在 `Ra1nesy/zhiyao-home` 右侧点 **Import**。项目名可用 `zhiyao-home`，项目根目录保留仓库根目录（`./`）。仓库里的 `vercel.json` 已声明 **Vite**、安装命令 `npm ci`、构建命令 `npm run build` 和输出目录 `dist`。环境变量留空，Node.js 使用平台默认的受支持版本（至少 22.13），不需要添加数据库或启用分析。
5. **部署并打开正式网址。** 点 **Deploy**，等部署显示 **Ready**。在项目的 **Domains** 找到正式的 `*.vercel.app` 地址，用 Chrome 打开并收藏。之后始终使用这个正式地址，预览网址可能会创建一份独立的浏览器数据。如果项目未跟踪 `main`，可在项目 **Settings → Environments → Production** 检查生产分支。
6. **迁移已有资料。** 在原来的浏览器和网址上进入「数据备份 → 导出 JSON」。将文件通过你信任的方式移到手机，在正式网址进入「数据备份 → 选择备份文件」，选择本地文件并确认。照片与记忆写入安卓 Chrome 的 IndexedDB，Vercel 仅托管应用的静态文件。部署时无需把私人照片或备份放入 GitHub。
7. **如果部署因提交作者失败。** 先确认 Vercel 关联的 GitHub 账号为 `Ra1nesy`。如果仍提示归属或提交作者问题，在 GitHub 网页打开本 README，点铅笔编辑，加一行部署备注，选择直接提交到 `main`。再到 Vercel 查看这个新提交的部署。 [Vercel 的提交作者排查说明](https://vercel.com/docs/deployments/troubleshoot-project-collaboration)

仓库的私有设置控制源码访问。正式网址能否被其他人打开，取决于项目的 **Deployment Protection** 设置；Vercel 的 **Standard Protection** 不保护正式域名。访客打开同一网址时，只能看到自己浏览器里的记录。应用没有同步接口。部署配置额外禁止页面发起网络连接和提交表单，原图预览与备份依然通过浏览器本地文件处理。 [Vercel 网站访问保护说明](https://vercel.com/docs/deployment-protection)

## 构建并部署到其他静态托管服务

```sh
npm ci
npm test
npm run build
npm run preview
```

打开终端显示的预览地址检查生产版本。开发地址和预览地址的端口通常不同，因此各有一份独立存储。

构建成功后，项目里会出现 **dist** 文件夹。这就是完整的网站。部署只需要上传这个文件夹里的内容，运行网站无需 Node.js 服务器或数据库。

1. 在静态托管服务中新建站点，选择上传静态文件，将 `dist` 内的 `index.html` 与 `assets` 文件夹一同上传。若服务接入 Git 仓库，构建命令填 `npm run build`，输出目录填 `dist`，Node.js 选择 22 或更新的 LTS。
2. 通过托管服务提供的 **HTTPS** 网站链接打开。网页可以放在域名根目录或子目录。若用 GitHub Pages，请先确认你的 GitHub 套餐支持从私有仓库发布，并核对网站访问范围。
3. 从旧地址导出备份，再到新地址导入。构建产物只有应用代码和首页插画，浏览器里的数据不会随构建产物一起发布。

## 开发者检查

`npm test` 会检查 IndexedDB 初始化、记录存取、原图备份往返、重复导入和损坏备份校验。`npm run build` 会进行 TypeScript 检查和 Vite 生产构建。

### 动效设置

在「我的 → 动画与交互」关闭「高级动效」即可停用转场和循环动画。小屋也遵循系统的减少动态效果设置。手机上可拉动弹窗顶部的短横条下滑关闭，原有关闭按钮也可以继续使用。

### 主题、壁纸与存储

「我的 → 外观与主题」可以选择纯白极简、曜石黑和原有的奶油暖粉、玫瑰夜色、清新晨光。跟随系统会在纯白极简和曜石黑之间切换。

进入「我的 → 壁纸与玻璃材质」，选择本地图片后可在预览上拖动裁剪位置，也可通过滑块微调。选择仅首页或全局，保存后生效。「恢复默认」会清除已保存的自定义壁纸和玻璃设置。壁纸原图与设置会随 JSON 备份导出。旧版 JSON 仍可导入，导入旧备份时保留当前壁纸。

「我的 → 存储空间」显示浏览器提供的站点用量和配额估算。主题和昵称等偏好保存在当前浏览器，壁纸原图与记录保存在本站点的 IndexedDB。

### Android APK

网页版和安卓版共享 React 源码。几点安卓端配置与操作见 [安卓手机构建、签名和安装](docs/android.md)。V1.3 采用内置离线资源，[后续在线更新设计](docs/resource-updates.md)记录版本、签名和回滚方案。
