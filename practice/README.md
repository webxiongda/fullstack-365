# 练习区：在 VS Code 里自己敲代码

> 新的 365 天完整版在项目根目录 `study-days/`：每天一个文件夹，自带讲解、例子、空白练习和期望输出。
> 先看 [study-days/README.md](../study-days/README.md)；这里保留早期的按天建文件命令，仍然可用。

网页负责"看懂"，这里负责"敲会"。每天的代码在这里自己写一遍，用命令和课程的真实输出逐行比对。

## 第一次

```bash
cd practice && uv sync && cd ..   # 装好和课程同版本的库（VS Code 补全、跳转用）
```

用 VS Code 打开 `practice/` 文件夹，右下角解释器选 `.venv`（`.vscode/settings.json` 已经指好）。
这里默认关掉了 AI 自动补全，练习时自己敲才记得住；想开就删掉 settings 里那几行。

## 每天

```bash
node practice/day.js 25          # 建好 practice/my/day025/ 的练习文件并打开 VS Code（已存在不覆盖）
node practice/day.js 25 check    # 运行你的代码，和课程真实输出逐行比对，告诉你第几行开始不同
node practice/day.js 25 answer   # 至少 check 过一次后才能看参考代码
node practice/day.js next        # 打开下一个还没通过的练习
node practice/day.js status      # 各阶段通过了多少
```

练习文件开头是当天的目标和动手任务（注释），下面空着让你写。

## 推荐顺序（每个课程日约 1 小时）

| 时间 | 在哪 | 做什么 |
|---|---|---|
| 5 分钟 | 网页"复习" | 先清到期的复习卡 |
| 20 分钟 | 网页当天课程 | 看大图 → 讲解 → 猜输出（先猜再点开） |
| 25 分钟 | VS Code | `node practice/day.js N`，看着讲解自己敲，`check` 到通过；再改一处代码，预测输出变化，再跑 |
| 10 分钟 | 网页 | 做题、写闭卷总结、点完成 |

卡住时把报错贴给网页第 ⑥ 部分的 AI 教练要提示，不要直接要答案。

## 说明

- 你的代码在 `practice/my/`，不进 Git；想留存可以单独建一个仓库。
- check 和课程校验器用同一套运行方式：有第三方库的天用 `uv run --with 固定版本` 运行，第一次会下载依赖。
- 项目日（每周第 6 天）的代码写在你自己的 YokeAgent 仓库里，这里只放课程日的示例代码练习。
