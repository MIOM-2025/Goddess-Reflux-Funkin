# Drunkness — 优化与修复说明

本文档记录 Drunkness 模组在 CodenameEngine v1.1.0 Experimental / Android 上所做的性能优化、Bug 修复，以及最终保留的显示改动。

---

## 一、GLSL ES 编译错误修复

CodenameEngine 的 shader 使用 GLSL ES 3.10，对整型/浮点类型比较严格；同时 OpenFL 会对 #pragma header 注入的变量做重命名处理。

- **snow.frag**
  - 'uvCentered.y *= -1' 改为 'uvCentered.y *= -1.0'（整型与浮点混用编译失败）。
  - '(LAYERS - i)' 改为 'float(LAYERS - i)'，避免整型参与浮点运算。
  - 所有 'if (x <= 0)'、'flixelColor.a == 0' 等比较统一使用浮点字面量。
  - vec3 构造全部使用浮点字面量。
- **radial.frag**
  - 'if (blur <= 0)' 改为 'if (blur <= 0.0)'。
- **bloom.frag**
  - TWO_PI 改为浮点常量 'PI * 2.0'；由 quality 参与的计算统一通过 'float(quality)' 转换。
- **lineboil.frag**
  - 用户 shader 中直接写 'texture(...)' 会被引擎扫描/改写成无效的 textureRESERVED；保留为 'texture2D(...)'。
- 修复后 latest.log 中不再出现 shader 编译错误。

---

## 二、性能优化

### 1. 渲染帧率

- **不限制帧率**：已移除帧率上限逻辑，沿用引擎默认/系统设置（引擎默认 120 fps）。
- 不提供自定义 FPS 面板；原始 FPS/debug 浮层保持隐藏。
- 进入模组时清空全局 FlxG.game filters（setFilters([])）。

### 2. 减少全屏 Shader Pass

- **合并 camGame 的多个全屏 Shader**：原来的相机/雪花/径向模糊/压暗等多个独立 pass 合并到 snowShader 一个 shader 中，由该 shader 内部按顺序处理：
  - 画面 warp；
  - 径向模糊；
  - 两层雪花（DEPTH/SPEED 与 DEPTH2/SPEED2）；
  - 雪花融化区域；
  - 暗角/压暗（darken）。
- **radial.frag** 同时支持 warp、radial blur、darken，供 bgCam（背景层）和 femmeNoteCam（音符层）复用，不再额外挂载独立的 warp/darken pass。
- 旧的独立 warp1、radial、darkenShader 不再叠加到 camGame；darkenShader 仅作为 gameplayShaders=false 时的兼容回退。
- **warp.frag** 化简为数学等价实现（去掉多余的 atan 计算）。

### 3. 模糊采样与 Shader 内部优化

- **snow.frag / radial.frag** 的径向模糊采样数改为 **6 次**（'const int nsamples = 6'）。
  - 循环步长在循环外预计算（'blur * (1.0 / float(nsamples - 1))'）；
  - 当 'blur <= 0.0' 时直接采样原图返回，不进入模糊循环。
- **snow.frag**：
  - 原来较贵的 tetra noise 替换为轻量 value noise + Dave Hoskins 风格 hash；
  - 雪花层使用便宜的 hash 取代逐层复杂噪声。
- **heatwave.frag**：
  - 'strength <= 0.0' 时直接返回原图；
  - 噪声随机函数改为便宜的 hash 实现，避免昂贵三角函数组合。
- **saturation.frag**：
  - 当 'sat == 1.0 && contrast == 1.0' 时直接输出原图；
  - 色相/对比度矩阵只在需要时计算。

### 4. 饱和度 Shader 按需挂载

data/events/Saturation Effect.hx：

- 初始状态 sat = 1、contrast = 1 时不挂载 saturation shader，不再全曲常驻一个无意义的全屏 pass；
- 事件真正把饱和度/对比度改离 1 时才 FlxG.game.addShader(saturation)；
- 瞬时事件与 tween 结束后自动判断，回到 sat = 1 且 contrast = 1 时调用 FlxG.game.removeShader(saturation)，避免和后续事件/谱面叠加态冲突。

### 5. Bloom（借鉴 QQ 发来的 bloom 并适配）

- 改为当前 bloom 的 **8-tap 径向采样 + screen blend** 结构，参数保留：
  - brightness、directions、quality、size、sampleScale；
  - size <= 0 或 brightness == 1.0 时直接返回，不执行采样；
  - 最终发光系数 'radialScale = 0.10 * sampleFactor'（在 QQ 风格基础上按观感调整）。
- 既保留泛光观感，又避免旧版高采样数带来的全屏开销。

### 6. 判定贴图预加载（解决密集段卡顿的关键）

songs/things.hx 的 postCreate 中预加载：

- ratingManager.ratingData 里的所有评级贴图（sick/good/bad/shit）；
- combo.png；
- num0.png ~ num9.png。

通过 'Paths.getFrames(Paths.image("game/score/..."), true)' 提前完成 frame/bitmap 缓存，避免在歌曲中途 combo 达到 10 时首次加载这些贴图造成卡顿。

---

## 三、Bug 修复

### 1. 密集段每颗音符 60~150ms 的卡顿

**现象**：19~20.5 秒密集段掉帧，手动游玩和旧 botplay 都卡，CPU botplay 不卡；内存不下降，不是 GC。

**定位**：

- 对命中阶段加探针后发现，耗时几乎全部发生在引擎显示判定后的 onRatingsShown 路径，单次命中会创建 5 个评级/combo/数字精灵与 tween；
- 首次出现 combo >= 10 时才开始调用 displayCombo / displayRatingNumbers，恰好此时需要懒加载 combo.png、num0~9.png，导致 60~130ms 的首次加载尖峰；
- 判定计算本身（ratingManager/updateRating）约 1ms，splash 约 0.2ms。

**修复**：

- things.hx 在 postCreate 预加载上述评级/combo/数字贴图（见上文）；
- 不再执行之前 'for (combo in comboGroup.members) combo.destroy(); remove(comboGroup);' 的删除逻辑，避免引擎继续创建不可见的精灵/tween 浪费性能。

### 2. 判定弹窗显示

- 最终按作者需求隐藏判定文本与 combo 数字：onNoteHit 中 'event.showRating = false'；
- **只隐藏显示**，判定、分数、准确率、combo 计数、血量、命中回血照常计算；
- note splash、箭头 press 动画、角色唱歌动画保留；
- score / misses / accuracy 三行 HUD 保持原版显示时机：
  - 开局 alpha = 0 隐藏；
  - step 192 显示；
  - step 1232 淡出。
- 预加载仍然保留：如果后续有脚本重新打开评级显示，也不会重新触发首次加载卡顿。

### 3. 玩家箭头渐显动画

data/stages/pandemonium.hx 中，玩家箭头（strumLines.members[1].members[0..3]）的渐显改为：

- 从左到右依次开始：步数 **108 / 112 / 116 / 120**（间隔 4 步）；
- 每个箭头：
  - alpha: 0 → 1，持续 **16 步**；
  - 从原位置上方 **15px** 向下移动到原位置（y = baseY - 15 → baseY）；
  - 下降与透明度都用 FlxEase.cubeOut，同时开始、同时结束（先快后慢）。
- 最右侧箭头在 step 120 开始，step 136 结束，与原透明度渐显完成时间一致；
- 玩家音符（notes）仍保持原来的同时淡入（120→136 步）。

### 4. FPS/调试浮层

data/global.hx 的 preStateCreate 中：

- 'Framerate.debugMode = 0'；
- 如果 Framerate.instance 已存在，直接将其 'alpha = 0'。

进入模组后的菜单与歌曲状态都不显示帧率/debug 浮层；不会修改引擎 Options 里的 fpsCounter 设置。

### 5. 谱面事件恢复

- 之前排查期间被实验性删除的 **18.984s Camera Movement** 事件已从备份还原，谱面事件保持完整（事件数/音符数校验通过）。

### 6. Botplay 脚本与调试代码清理

- botplay 脚本已从最终发布版彻底移除（data/scripts/botplay.hx 删除、things.hx 中 importScript 去掉）；
- 排查期间发现的问题记录：MIOM botplay 里对每个 Strum 设置 'obj.cpu = true' 无效，CodenameEngine 真正的 CPU 开关是 'StrumLine.cpu'；该脚本本身不再包含在发布版中；
- 已移除所有临时诊断代码：
  - [FPSLOG] 低帧率监控；
  - [GAP] 帧间隔日志；
  - [HITPROBE] 命中阶段探针；
  - [PERF] 计时日志；
  - [FLASH] / [CAMMOVE] 日志；
- 最终模组内没有任何 'trace(...)' 调用；
- 临时备份、探针目录（Drunkness-optimize-backup、Drunkness-shaders-backup、shader-verify、miom-probe 等）已删除。

---

## 四、最终保留的效果

- 背景 / 音符层的 radial blur（blur = 0.015）保留；
- 雪花（两层）、雪花融化区域、warp、darken 保留；
- QQ 风格 bloom 保留（8-tap、screen blend、按观感调整的发光强度）；
- 饱和度按需挂载，事件仍按原谱面时间生效；
- 玩家箭头渐显：左→右依次、上→下 15px、与透明度同步；
- note splash、箭头 press、角色唱歌动画保留；
- 判定弹窗（评级字/combo 数字/combo 字）隐藏；
- 分数/准确率/misses HUD：开局隐藏、step 192 显示、step 1232 淡出；
- 帧率上限已移除（沿用引擎默认/系统设置）；
- 进入模组后隐藏 FPS/debug 浮层，不添加自定义 FPS 面板。

- 创作者界面：已加入 MIOM 条目，只显示英文职责 Performance Optimization；图标已包含 MIOm 字形，因此条目下方不再重复名称。

---

## 五、涉及文件

- shaders/snow.frag
- shaders/radial.frag
- shaders/bloom.frag
- shaders/heatwave.frag
- shaders/saturation.frag
- shaders/warp.frag
- shaders/lineboil.frag
- data/stages/pandemonium.hx
- data/scripts/dust-shader.hx
- songs/things.hx
- songs/stage_cammovement.hx
- data/events/Saturation Effect.hx
- data/events/Camera Movement.hx
- data/global.hx
- songs/swings-hell-tequilla/charts/hard.json（恢复事件）
- 已删除：data/scripts/botplay.hx

#所有优化都是由溜溜梅(LLM deepseek)完成的