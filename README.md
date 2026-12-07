<div align="center">

# Lumarcade

**自托管、开箱即用的个人照片与视频时光库（Windows 本地增强版）**

专为桌面与移动端日常浏览打磨：方形密铺图库 · 竖屏视频「连播」· 随机「漫游」· 原生体验「私密空间」· 高精度 AI 人脸 · 智能闲时自动调度

<p>
  <a href="https://github.com/YuQueMAX/Lumarcade/releases/latest">
    <img src="https://img.shields.io/github/v/release/YuQueMAX/Lumarcade?label=%E6%9C%80%E6%96%B0%E7%89%88%E6%9C%AC&style=for-the-badge&color=4c6ef5" alt="Latest Release" />
  </a>
  <a href="https://github.com/YuQueMAX/Lumarcade/releases">
    <img src="https://img.shields.io/github/downloads/YuQueMAX/Lumarcade/total?label=%E6%80%BB%E4%B8%8B%E8%BD%BD&style=for-the-badge&color=12b886" alt="Total Downloads" />
  </a>
  <img src="https://img.shields.io/badge/Platform-Windows%20x64-0078D6?style=for-the-badge&logo=windows" alt="Windows x64" />
  <img src="https://img.shields.io/badge/PWA-iOS%20%26%20Android-228be6?style=for-the-badge" alt="Mobile PWA" />
</p>

<!-- LATEST_VERSION_START -->
> **最新版本**：[`1.7.0.71`](https://github.com/YuQueMAX/Lumarcade/releases/tag/1.7.0.71)（2026-12-08 05:48 北京时间） · [⬇️ 直接下载 Windows x64 独立版](https://github.com/YuQueMAX/Lumarcade/releases/download/1.7.0.71/librephotos-1.7.0.71-windows-x64.zip) · [📦 全部版本](https://github.com/YuQueMAX/Lumarcade/releases)
>
> <sub>官网自动同步时间（北京时间）：2026-12-08 05:52（每日 13:30 自动更新）</sub>
<!-- LATEST_VERSION_END -->

</div>

---

## 核心特性

<table>
  <tr>
    <td width="50%">
      <h3>🖼️ 原生方形图库</h3>
      默认采用无时间轴 1:1 等宽方形密铺网格，照片墙紧凑清爽；右上角可随时切换「方形 / 紧凑 / 标准」三种布局。
    </td>
    <td width="50%">
      <h3>🎬 竖屏「连播」与随机「漫游」</h3>
      内置类短视频垂直沉浸流「连播」（支持静音续播与滚轮切换）和「漫游」（每次 5 项、支持持久化与仅视频模式）。
    </td>
  </tr>
  <tr>
    <td width="50%">
      <h3>🔒 原生体验「私密空间」</h3>
      独立口令保护、无须先建相册即可直接上传或全选移入；支持选择图库文件夹保存、自带私密回收站（恢复/彻底删除）、移出回图库及全屏灯箱。
    </td>
    <td width="50%">
      <h3>🧠 高精度 AI 人脸与视频多帧</h3>
      默认内置高精度 <code>buffalo_l</code> (ResNet50) 模型、MLP 余弦相似度门控防误认、16 帧 1280p 并行视频人脸扫描，已识别页默认折叠紧凑展示。
    </td>
  </tr>
  <tr>
    <td width="50%">
      <h3>🌙 智能闲时自动调度</h3>
      本地学习你的 24 小时活跃规律，连续空闲且处于低活跃时段自动执行增量扫描、人脸补扫与聚类；回来浏览或看视频时自动降档让路。
    </td>
    <td width="50%">
      <h3>⚡ 统一性能档位与极速上传</h3>
      管理设置内提供「安静 / 均衡 / 快速」统一档位，自动联动后台 SQLite Worker 并发（2/4/8）、主图库分片大小（2/8/16 MB）与私密上传并发（1/3/4）。
    </td>
  </tr>
  <tr>
    <td width="50%">
      <h3>📱 全端手势与灯箱体验</h3>
      全屏灯箱支持下滑关闭、底部 7 张（桌面）/ 5 张（手机）缩略图预览条直跳、手机两段点击原地静音预览，以及清爽的 4 标签页设置界面。
    </td>
    <td width="50%">
      <h3>📦 Windows 单包开箱即用</h3>
      免 Docker、免配置环境；单压缩包内置完整服务端、前端、FFmpeg 与 WebGPU GPU 加速，程序与数据目录完全分离，升级零风险。
    </td>
  </tr>
</table>

---

## 三步快速开始（Windows）

1. **下载安装包**：前往 [Releases 最新版本](https://github.com/YuQueMAX/Lumarcade/releases/latest) 下载 `librephotos-<版本>-windows-x64.zip`（建议顺手核对同页的 `SHA256SUMS`）。
2. **解压并启动**：解压后得到 `librephotos/` 目录，双击 `librephotos.exe` 或通过命令行指定数据目录启动：
   ```powershell
   .\librephotos.exe --data-dir .\data run --host 0.0.0.0 --no-browser
   ```
3. **打开浏览 & 手机安装为全屏应用**：
   - 浏览器访问 `http://127.0.0.1:8000`（局域网手机访问电脑的局域网 IP + `:8000`）。
   - **iOS Safari**：点底部分享按钮 →「添加到主屏幕」，自动全屏独立窗口打开。
   - **Android Edge / Chrome**：若通过局域网 HTTP 访问，可在 `edge://flags` 或 `chrome://flags` 开启 `Insecure origins treated as secure` 并填入局域网地址重启，随后点击「安装」即可全屏运行。

---

## 最近版本更新

<!-- LATEST_RELEASES_START -->
<details open>
<summary><strong>1.7.0.71</strong> · 2026-12-08 05:48 — <a href="https://github.com/YuQueMAX/Lumarcade/releases/tag/1.7.0.71">查看详情</a> · <a href="https://github.com/YuQueMAX/Lumarcade/releases/download/1.7.0.71/librephotos-1.7.0.71-windows-x64.zip">下载安装包</a></summary>

本版是 LibrePhotos（MIT，© 2017 Hooram Nam）的修改版本，非官方发布，与 LibrePhotos 项目无隶属关系。
- 新增「智能闲时自动调度」（管理区域 → 概览与性能）：在本地按 24 小时统计活跃时段（无隐私数据），自动学习低活跃空闲窗口；当连续空闲达到设定时长（15 / 30 / 60 分钟）且队列空闲时，自动执行勾选的增量扫描、补扫人脸（含视频多帧）与人脸聚类训练。
- 支持「使用期间自动降档让路」：检测到用户正在浏览或播放视频时，后台 Worker 自动临时降至「安静」档位避免抢占硬盘与显卡，离开 5 分钟后自动恢复设定档位；管理界面新增 24 小时活跃/闲时柱状图与重置学习记录按钮。
- 修复手机端两段点击视频预览会被模拟鼠标 `pointerleave` 或 1px 地址栏滚动抖动提前取消的问题：首次轻点后会稳定保持原地静音播放，之后任意时间再次轻点都能直接进入灯箱，仅在页面真实滚动超过 24px 或点击其他区域时停止。
- 修复部分 Android 浏览器实时转码播放 HEVC 视频时无声的问题：实时转码命令显式输出标准立体声 `AAC (44.1 kHz, 128 kbps)`，并在进入灯箱播放时主动停止残留的网格静音预览。

</details>

<details>
<summary><strong>1.7.0.70</strong> · 2026-12-08 03:12 — <a href="https://github.com/YuQueMAX/Lumarcade/releases/tag/1.7.0.70">查看详情</a> · <a href="https://github.com/YuQueMAX/Lumarcade/releases/download/1.7.0.70/librephotos-1.7.0.70-windows-x64.zip">下载安装包</a></summary>

本版是 LibrePhotos（MIT，© 2017 Hooram Nam）的修改版本，非官方发布，与 LibrePhotos 项目无隶属关系。
- 新增私密空间独立「回收站」标签：在私密空间内删除（无论是图库移入还是直接上传）均改为移入私密回收站（仍受口令保护，不泄露到外部公共回收站），回收站内支持「恢复」与「彻底删除」；网格多选栏与灯箱新增独立的「移出回图库」按钮用于退回主图库。
- 私密空间直接上传新增「保存文件夹」选择与可选子文件夹：可直接保存到已配置的图库目录并入库标记为私密，日后移出即可无损退回图库；同时为移入私密空间、直接上传及批量操作全面加入实时进度条。
- 人脸页面「已识别」标签默认折叠全部人物分组，进入即可看到紧凑人物墙，点击任意人物或顶部按钮可随时展开。
- 默认人脸识别模型升级为高精度 `buffalo_l`（ResNet50），收紧默认聚类参数（`cluster_selection_epsilon = 0.80`、`min_samples = 2`、`min_face_size = 0.04` 过滤背景模糊小脸），并对 MLP 分类预测加入余弦相似度下限门控（`0.42`），大幅减少将不同人物误归为同一人的情况。
- 改进视频多帧人脸扫描：支持 `MM:SS` / `HH:MM:SS` 视频时长格式与 `ffprobe` 兜底探查，单视频抽帧上限提升至 16 帧，抽帧按最大宽度 1280px 缩放并采用 4 线程并行抽帧提速。
- 合并后台并发与上传策略为统一的「安静 / 均衡 / 快速」性能档位开关：安静档限制 SQLite 最多 2 Worker / 2 MB 上传分片 / 1 并发私密上传，均衡档（默认）限制 4 Worker / 8 MB 分片 / 3 并发，快速档放开至 8 Worker / 16 MB 分片 / 4 并发，兼顾机械盘与高速固态硬盘。
- 将「设置」页面整理为 4 个清晰胶囊标签页（常规与显示、扫描与整理、人脸与 AI、高级与维护），将「管理区域」整理为 4 个标签页（概览与性能、用户与分享、任务与服务、工具与日志），大幅减少单页信息拥挤。

</details>

<details>
<summary><strong>1.7.0.69</strong> · 2026-12-08 01:11 — <a href="https://github.com/YuQueMAX/Lumarcade/releases/tag/1.7.0.69">查看详情</a> · <a href="https://github.com/YuQueMAX/Lumarcade/releases/download/1.7.0.69/librephotos-1.7.0.69-windows-x64.zip">下载安装包</a></summary>

本版是 LibrePhotos（MIT，© 2017 Hooram Nam）的修改版本，非官方发布，与 LibrePhotos 项目无隶属关系。
- 修复在图库或相册中使用「全选」后点击「移入私密空间」显示 0 项且无法移入的问题：私密空间导入接口现已支持全选查询与反选排除，弹窗正确显示选中数量并在移入完成后自动刷新图库与相册列表。

</details>

<details>
<summary><strong>1.7.0.68</strong> · 2026-12-08 00:43 — <a href="https://github.com/YuQueMAX/Lumarcade/releases/tag/1.7.0.68">查看详情</a> · <a href="https://github.com/YuQueMAX/Lumarcade/releases/download/1.7.0.68/librephotos-1.7.0.68-windows-x64.zip">下载安装包</a></summary>

本版是 LibrePhotos（MIT，© 2017 Hooram Nam）的修改版本，非官方发布，与 LibrePhotos 项目无隶属关系。
- 图库新增「方形」网格布局并设为默认：跨天连续展示 1:1 等宽方形网格，不显示日期时间轴分隔标题；右上角显示选项菜单保留「方形 / 紧凑 / 标准」三种布局可随时切换，升级后原默认紧凑布局会自动切换为方形布局。
- 灯箱底部缩略图预览条扩展为桌面端 7 张、手机端 5 张，居中跟随当前项，支持直接点击任意缩略图跳转。
- 改进触控设备上的视频网格预览：改为两段点击交互，首次轻点原地静音播放且松手后继续播放，再次点击当前预览视频进入灯箱，滚动页面或点击其他区域自动停止。
- 侧边栏仅常驻保留「图库」与「回收站」，其余 14 个功能入口统一收纳进「自定义侧边栏」面板（常用项与扩展项以分隔线区分），移除列表中的「已固定」分组标题。
- 私密空间支持无须新建相册即可直接上传与移入：解锁后默认直接进入「全部」1:1 方形密铺网格，顶部工具栏随时可上传，从图库「移入私密空间」也不再强制自动新建相册；子相册收纳为顶部轻量筛选与 `+` 新建入口，修改口令收进右上角钥匙图标弹窗。
- 私密空间网格对齐原生图库体验：移除卡片边框与下方文件名，支持桌面悬浮与手机两段点击原地静音预览视频，左上角提供圆形勾选按钮，多选后底部弹出磨砂胶囊操作栏（支持全选、`Esc` 取消、批量删除）。
- 私密空间查看器升级为全屏黑底灯箱，支持左右滑动与方向键切换、下滑关闭、底部缩略图预览条（桌面 7 张 / 手机 5 张，点击直跳）以及确认删除。

</details>

<details>
<summary><strong>1.7.0.67</strong> · 2026-12-07 23:28 — <a href="https://github.com/YuQueMAX/Lumarcade/releases/tag/1.7.0.67">查看详情</a> · <a href="https://github.com/YuQueMAX/Lumarcade/releases/download/1.7.0.67/librephotos-1.7.0.67-windows-x64.zip">下载安装包</a></summary>

本版是 LibrePhotos（MIT，© 2017 Hooram Nam）的修改版本，非官方发布，与 LibrePhotos 项目无隶属关系。
- 修复「漫游」页观看视频退出或切换页面后当前 5 条内容被重新随机刷新掉的问题：关闭窗口重新聚焦与重连时的自动重拉，并将当前 5 条批次、选中项、仅视频开关及去重记录持久保存；只有主动点击「再来一批」或切换「仅视频」时才会换新一批。
- 同步灯箱与「漫游」预览区状态：在灯箱内翻到任意一条后关闭，外面的大图与胶片条自动停留在刚看完的那一条。
- 优化「漫游」页视觉与交互：主预览区升级为柔和圆角、微光边框与毛玻璃播放按钮，右上角增加计数胶囊，支持左右悬浮箭头与键盘 `← / →` 切换；底部 5 张缩略图居中对称排布，未选中项适度压暗以突出当前项，视频角标移至右下角不遮挡主体；顶部工具栏收简并为「再来一批」增加加载状态反馈。

</details>

<details>
<summary><strong>1.7.0.66</strong> · 2026-12-07 23:05 — <a href="https://github.com/YuQueMAX/Lumarcade/releases/tag/1.7.0.66">查看详情</a> · <a href="https://github.com/YuQueMAX/Lumarcade/releases/download/1.7.0.66/librephotos-1.7.0.66-windows-x64.zip">下载安装包</a></summary>

本版是 LibrePhotos（MIT，© 2017 Hooram Nam）的修改版本，非官方发布，与 LibrePhotos 项目无隶属关系。
- 图库顶部「回忆」条改为可选设置（`设置 → 界面 → 在图库顶部显示回忆`），默认关闭；关闭后图库页不再显示回忆条与发起对应请求，独立的「回忆」页面仍可随时进入。
- 「连播」交互打磨：进入默认静音起播并在会话内记住用户的声音开关状态；保留 5 分钟会话记录，5 分钟内退出再进直接接续刚才的队列、停留位置与方向筛选；桌面端鼠标滚轮增加步进冷却（每滚一次稳稳切一条）；顶部返回与方向筛选浮层播放 3 秒后自动淡出，动鼠标、触摸或按键立刻浮现；下一条视频提前预热元数据以缩短切条起播等待。
- 灯箱新增未放大状态下的下拉关闭手势：向下拖拽时画面跟手位移、轻微缩放并渐隐，拉过阈值或快速下滑即关闭灯箱，短拉则平滑回弹。
- 图库与视频列表多选操作栏改为底部居中毛玻璃悬浮胶囊（手机端自动避开底部导航栏），并支持按 `Esc` 一键退出多选；长列表向下滚动后右下角浮现轻量「回到顶部」按钮。
- 微调手机底部导航栏 5 个入口在窄屏下的间距、胶囊宽度与点击热区，加入轻按回弹反馈并遵守系统减弱动态效果偏好。

</details>
<!-- LATEST_RELEASES_END -->

---

<div align="center">

基于 [LibrePhotos](https://github.com/LibrePhotos/librephotos) 持续定制优化 · 欢迎在 [Releases](https://github.com/YuQueMAX/Lumarcade/releases) 获取最新版本

</div>
