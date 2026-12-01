# V1.6.4 设计调研与页面审计

调研以 2026-12-01 获取的 README、组件源码及项目发布的界面材料为准。表中的许可证是对应 GitHub 仓库的标注。小屋本次独立实现组件，未引入这些项目的源代码、截图、依赖、服务或数据模型。

| 参考项目 | 实际查看材料与发现 | 小屋采用的思路 |
| --- | --- | --- |
| Ionic Framework（MIT） | README、移动 Chrome 的 Item 和 Sheet 自动化截图、`item.tsx` 的插槽和 inset 分隔线、`content.tsx` 及 `modal.tsx` 的滚动容器。 | 设置行固定标签与尾部区域，标题和安全区统一。 |
| Memos（MIT） | README 中浅色时间轴截图，`MemoEditor.tsx` 的阅读、编辑和草稿分支，`MemoHeader.tsx` 的元信息结构。 | 保留按日期阅读的时间轴，正文优先，保存从正文滚动区分离。 |
| FastMemo（AGPL-3.0） | README 的移动端截图合集，`NoteCard.tsx` 的标题、摘要和日期行限制。 | 双列便签让标题、正文摘要、时间区别呈现。 |
| Super Productivity（MIT） | README 的产品录屏帧，`task-list.component.html` 的已完成任务区域及 `task.component.html` 的单项控件。 | 待办保持可快速勾选，时间和优先级退居正文下方。 |
| Ente Photos（AGPL-3.0） | README 的手机、桌面、平板相册截图，`home_gallery_widget.dart` 的图库分组组件及实际网格的入口。 | 缩略图优先，收藏叠放于图上，完整备注留在查看或详情。 |
| Vaul（MIT） | README 的维护状态说明，`src/index.tsx` 的拖动、速度与滚动互斥，`test/src/app/nested-drawers/page.tsx` 的嵌套示例，官方演示实际打开的底部抽屉。 | 把拖动限定到手柄，保留原生对话框焦点及顶层关闭，内层不叠第二层背景遮罩。 |
| 9Notes（未识别到仓库许可证） | README、公开 Web 应用的移动空态与实际新建后的编辑器、`EditorPanel.tsx` 和 `SearchDialog.tsx`。README 的截图附件访问时返回 404。 | 保留正文阅读宽度与清晰的编辑/查找入口，沿用小屋的显式保存规则。 |

参考仓库及对应源码版本

- [Ionic Framework](https://github.com/ionic-team/ionic-framework/tree/3bdc3dec8244e8682439d4163970940217a9be6e)
- [Memos](https://github.com/usememos/memos/tree/980c6d8d4206660ec3044b64f06faecd50fe0c8e)
- [FastMemo](https://github.com/ontech7/fastmemo-app/tree/2c126c9b0723b66de14da704254edafc3795488d)
- [Super Productivity](https://github.com/johannesjo/super-productivity/tree/d65f06ff335081aede0dd6fd194fd54149d81d53)
- [Ente Photos](https://github.com/ente-io/ente/tree/f35447dd4b38065b1f634be45cf5732d33b291ca)
- [Vaul](https://github.com/emilkowalski/vaul/tree/3e97aac6a38e4481bade71d7233ed6002e80f9b0)
- [9Notes](https://github.com/p32929/notes/tree/2a7c86a97d4a8b0d1d49ecadc30b31b1530b7af0)

## 小屋页面审计

| 范围 | V1.6.3 所见 | 调整计划 |
| --- | --- | --- |
| 手账三个分类 | 固定定位的新增按钮位于被 `animateRoom` 临时 transform 的 `main` 内。transform 建立固定定位包含块，动画结束后按钮才重新相对视窗定位。 | 同一个按钮移到应用外壳层，业务动作由当前分类决定。键盘出现时暂时隐藏。 |
| 我的与学习设置 | 有返回栏，但内容边距、组标题、行以及原生选择器视觉规格不一致。课表导入、节假日、学期、节次和统计页也有相同问题。 | 共用二级导航、设置组、表单组与操作栏。课程编辑按资料、节次和周次分组。 |
| 知遥的家二级入口 | 相册和参考图共享图格，但备注会拉长浏览列表。图片选择与编辑布局散落。角色与衣柜详情共用通用弹层。 | 图格强调图片与标题，角色、衣柜保留各自布局。共用图片选择、查看、正文详情及编辑。 |
| 弹层与详情 | 自定义选择菜单和普通弹层分别管理焦点及关闭。很长的编辑表单会把保存按钮卷出屏幕。 | 共用底部面板及确认样式，内容独立滚动，移动端动作栏清晰可达。 |
| 约束 | 首页、学习表格、三类手账、主题、小龙、壁纸和离线数据均已形成稳定结构。 | 保留该结构和数据格式，无新依赖。 |

## 验收记录

- 通过 11 项自动化测试、TypeScript 检查、生产构建及本地 Android 测试包构建。
- Chromium 在 320、390 和 1280 像素宽度下走查 21 个二级页面。手账入页和跨分类采样 33 帧，新增按钮复用同一个节点，采样期间坐标一致。
- 浏览器验证了模拟键盘避让、底部面板手柄拖动、嵌套面板退出和背景遮罩、图片本地预览和返回入口。Android 真机系统返回、WebView 与系统键盘表现，以及实际覆盖安装尚未实测。
