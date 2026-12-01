# V1.6.2 视觉修复记录

## 回归来源

- V1.5 的 `e80a640` 在公共玻璃样式中使用可调底色、背景模糊和光学边缘。V1.6 的 `ae57fc3` 保留这些规则，课表和首页组件加入后仍沿用各自的表面样式。
- V1.6.1 的 `4a18348` 将浮层与弹窗底色的默认不透明度分别抬到约 95% 和 97%，内容模糊缩小到原参数的 38%。课表和手账直接使用实色底，壁纸上的标题、问候语和设置分组标题也增加了实色背板。
- 普通页面转场曾改变整个正文的透明度。此层在动画期间可能成为新的 backdrop root，限制子元素从正文后面的壁纸取样。

## 修改文件

| 文件 | 修改内容 |
| --- | --- |
| `src/interface.css`，替代 `src/v161.css` · `src/style.css` | 分离内容、设置组、浮层、弹窗四层材质。统一边缘反光、饱和度、按压光泽、纯色和轻量降级，并落实设计稿比例。 |
| `src/appearance-ui.tsx`、`src/motion.ts` | 用公共接口指定材质层。分类指示器可在位移中改向，页面过渡保留位移并避免整页透明度变化。 |
| `src/main.tsx`、`src/home-widgets.tsx`、`src/wallpaper.tsx` | 对齐日期、问候和学习概览。手账分类统一搜索、更多与新增入口。壁纸编辑器沿用原有设置和行为。 |
| `src/study/center.tsx`、`src/study/timetable-layout.ts`、`test/study.test.mjs` | 将课表提示收进帮助弹窗，跨节次课程合并为连续色块。保留在空白格添加、长按编辑、周次切换，并测试重叠和隐藏节次。 |
| `src/family.tsx`、`src/collections.tsx`、`src/settings.tsx` | 写真封面与房间入口、手账月分组、独立个人资料和玻璃设置组。 |
| `package.json`、`package-lock.json`、`android/app/build.gradle`、`README.md` | 版本标识与文档。Android 包名、签名机制、IndexedDB 与备份结构沿用原配置。 |

截图中的课程、记忆和图片取自隔离的浏览器测试数据。浏览器验收使用内置 APK 网页资源及其 CSP。Android WebView 的实际合成边缘、低端设备帧率和实机覆盖安装需在手机上验证。
