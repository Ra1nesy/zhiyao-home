# 用安卓手机构建并安装知遥的小屋

## 第一次试用

1. 用安卓 Chrome 登录有权限访问 `Ra1nesy/zhiyao-home` 的 GitHub 账号。打开仓库的 **Actions**，选 **Android APK**。界面太窄时，用 Chrome 菜单切换「桌面版网站」。
2. 点 **Run workflow**。分支选 **main**，构建类型选 **debug**，再点绿色按钮。安卓工程或构建配置推送到 `main` 后，也会自动生成测试包。纯网页源码提交可按需手动触发。
3. 打开刚才的运行记录。状态为绿色后，到底部 **Artifacts** 下载 `zhiyao-home-debug-编号`。若构建失败，可点失败步骤查看错误。
4. 在手机「文件」中解压下载的 ZIP，点里面的 APK。若系统弹出安装授权，到提示的设置页面为当前打开 APK 的应用启用「允许安装未知应用」，返回后继续。安装后在桌面点「知遥的小屋（测试版）」。
5. 首次安装后可以打开飞行模式再冷启动，检查首页、相册和手账。测试包使用独立的 `com.ra1nesy.zhiyaohome.debug`，GitHub 临时构建机上的测试签名可能随构建变化。正式包使用下面的固定签名流程。测试资料可先导出 JSON，再导入正式包。

## 在手机上建立固定签名

这部分只做一次。使用 Termux 在手机本地创建签名文件。Termux 与可选的 Termux:API 请从同一个官方发行渠道安装。有签名文件时直接使用原有文件。 [Termux 官方安装说明](https://github.com/termux/termux-app#installation)

1. 打开 Termux，运行下面的命令。若软件源显示不同的 JDK 版本，可用 `pkg search openjdk` 查看并选择可用版本。

   ```sh
   pkg update
   pkg install openjdk-21
   umask 077
   mkdir -p ~/zhiyao-signing
   cd ~/zhiyao-signing
   keytool -genkeypair -v -storetype PKCS12 -keystore zhiyao-release.p12 \
     -alias zhiyao-home -keyalg RSA -keysize 3072 -validity 10000
   ```

   按提示输入并记住强密码，证书信息可填写项目名称。PKCS12 使用同一密码保护存储和密钥。请把 `zhiyao-release.p12` 和密码妥善备份。以后覆盖安装需要同一把私钥。

2. 生成 GitHub 需要的文本和值。运行第二条命令时会输入密钥库密码。确认命令成功，再计算指纹。

   ```sh
   base64 -w 0 zhiyao-release.p12 > zhiyao-release.b64
   keytool -exportcert -keystore zhiyao-release.p12 -alias zhiyao-home -file signing-cert.der
   sha256sum signing-cert.der
   ```

3. 在安卓 Chrome 打开仓库，进入 **Settings → Secrets and variables → Actions → Secrets → New repository secret**。逐项创建下表中的四个 **Repository secrets**。使用同渠道的 Termux:API 时，可在 Termux 安装 `pkg install termux-api`，然后运行 `termux-clipboard-set < zhiyao-release.b64`，回到 GitHub 粘贴。也可用 `cat zhiyao-release.b64` 显示后在 Termux 内选中整行复制。不要把密钥、Base64、密码贴进 GitHub 提交、Issue 或聊天。

   | Secret 名称 | 内容 |
   | --- | --- |
   | `ANDROID_KEYSTORE_B64` | `zhiyao-release.b64` 的完整内容 |
   | `ANDROID_KEYSTORE_PASSWORD` | 生成 PKCS12 时的密码 |
   | `ANDROID_KEY_ALIAS` | `zhiyao-home` |
   | `ANDROID_KEY_PASSWORD` | 同一个 PKCS12 密码 |

4. 在同一处切换到 **Variables → New repository variable**。创建 `ANDROID_SIGNING_CERT_SHA256`，填入 `sha256sum signing-cert.der` 输出开头的 64 位十六进制指纹。这个值是公钥证书指纹。构建会核对它，防止误用另一把签名密钥。保存后可删除 Base64 临时文件，保留并安全备份原始 PKCS12。

   ```sh
   rm zhiyao-release.b64 signing-cert.der
   ```

5. 返回 **Actions → Android APK → Run workflow**，分支选 **main**，构建类型选 **release**。成功后下载并解压 `zhiyao-home-release-编号`，安装里面的 APK。产物附带 `SHA256SUMS.txt`，可在 Termux 用 `sha256sum -c SHA256SUMS.txt` 校验解压出的 APK。 [打开构建记录](https://github.com/Ra1nesy/zhiyao-home/actions/workflows/android.yml)

## 覆盖安装与从网页版迁移

- 正式应用 ID 固定为 `com.ra1nesy.zhiyaohome`，本地资源始终使用 `https://localhost`。用同一签名和更高版本号的正式 APK 直接覆盖安装。例如打开新 APK 后，安装界面应提示更新现有应用。重新运行旧的构建记录会沿用它的版本号，要升级请新建一次构建。
- 如果系统提示签名冲突或降级，保留已安装的应用，先核对所下载的 APK 及签名。卸载应用或清除其数据会删除该应用的本地资料。
- 在网页版打开「我的 → 备份与恢复」导出 JSON。在 APK 中打开同一菜单，选「选择备份文件」并确认。照片、手账、档案、穿搭和脸部参考可通过备份迁移。主题、昵称等浏览器偏好可在安卓版设置页重新选择。旧备份中的课表或壁纸字段会被忽略。
- 安卓版导出时，在系统选择器中选手机的「下载」等本地目录。应用通过 Android 文件选择器写入你选择的文件，导入与导出由你主动操作。APK 和网页各有独立的本地数据。

## 开发命令

使用 Node.js 24、JDK 21 和 Android SDK 36。保留 Vercel 的现有网页部署设置。

```sh
npm ci
npm test
npm run build
npm run android:sync
npm run android:open
```

`android:sync` 构建带离线内容安全策略的网页产物，并同步至 Android 工程。也可进入 `android` 后执行 `./gradlew :app:assembleDebug`，产物位于 `android/app/build/outputs/apk/debug/`。
