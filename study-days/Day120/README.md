# Day 120 · JSON Schema 与 Structured Output

> 第 18 周 · 结构化输出与工具调用 ｜ 阶段 P2 · Q2 · Java + AI 生产落地
> 日期：2027-04-19（周一） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能写出给模型用的 JSON Schema，说清 JSON Mode 和 Structured Output 的区别，并在服务端用 jsonschema 校验模型输出

**为什么值得学**：Agent 的每一步决策、工具参数、抽取结果都要变成程序能用的 JSON；"怎么让模型稳定输出 JSON"是 AI 应用面试的高频题，也是 YokeAgent 工具系统的基础

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. JSON Mode 和 Structured Output 的区别？
2. strict 模式对 Schema 有什么要求？
3. 有了 Structured Output 为什么还要服务端校验？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| JSON Schema | 描述"一个 JSON 应该长什么样"的标准，本身也是 JSON，类似 TS 的类型声明但能在运行时校验 |
| JSON Mode | 只保证模型输出是**合法 JSON**，不保证字段对 |
| Structured Output | 把 Schema 交给模型服务，**保证输出符合这个 Schema** |
| strict 模式 | Structured Output 的严格开关，对 Schema 写法有额外要求 |
| 约束解码 | 生成每个 token 时屏蔽会违反 Schema 的候选，从源头保证格式 |
| additionalProperties | 是否允许 Schema 里没写的字段，设成 false 就是"不许多字段" |

**结论**：让模型输出 JSON 有三档可靠性：**prompt 里要求**（经常出错）< **JSON Mode**（保证能解析，不保证字段）< **Structured Output + strict**（保证符合 Schema）。但无论哪一档，**服务端都要再校验一次**，因为业务规则（如标题长度、数值范围）不一定被厂商完整支持，换个不支持的模型也会退化。

**1. JSON Schema 常用关键字**

| 关键字 | 作用 | TS 对照 |
| --- | --- | --- |
| type | string / number / integer / boolean / array / object / null | 基础类型 |
| properties + required | 有哪些字段、哪些必填 | `{ a: string; b?: number }` |
| enum | 只能取这几个值 | `'low' \| 'high'` |
| items / minItems | 数组元素类型和最少个数 | `string[]` |
| maxLength / minimum / maximum | 字符串长度、数值范围 | 无，要靠 zod |
| additionalProperties: false | 不允许多余字段 | 精确对象类型 |
| $defs + $ref / anyOf | 复用子结构 / 多选一 | 类型别名 / 联合类型 |

**2. 两种接口写法（以 openai 3.66.0 为准）**

```
# JSON Mode：只保证是 JSON，prompt 里必须提到 "JSON"
client.chat.completions.create(model=..., messages=...,
    response_format={"type": "json_object"})

# Structured Output：把 Schema 交给模型服务
client.chat.completions.create(model=..., messages=...,
    response_format={"type": "json_schema",
                     "json_schema": {"name": "task_plan", "schema": PLAN_SCHEMA, "strict": True}})
```

- **strict 的两条硬规则**（今天代码的 `strict_problems` 检查的就是这两条）：每个 object 都要写 `additionalProperties: false`；**所有字段都必须出现在 required 里**。"可选字段"要写成 `"type": ["string", "null"]`，让模型显式输出 null。
- strict 只支持 JSON Schema 的一个子集，部分校验关键字（如长度、数值范围、正则）在不同厂商、不同版本里支持程度不同，以厂商文档为准，**不支持的规则放到服务端校验**。
- 模型可能拒答（安全原因），OpenAI 会在消息的 `refusal` 字段里说明，这时 content 为空，代码要处理。
- 很多国内厂商目前只支持 JSON Mode 或工具调用，YokeAgent 网关要做降级：支持 strict 就用，不支持就 JSON Mode + 服务端校验 + 失败重试（第 123 天）。

**3. 约束解码是怎么"保证"的**

模型每一步都输出下一个 token 的概率分布（第 58 天）。约束解码在采样前，根据 Schema 和已经生成的内容，把会导致格式非法的 token 概率置为 0。比如已经生成了 `{"priority": "`，下一个 token 只允许是 low / medium / high 的开头。所以它保证的是**格式**，不保证**内容对**：priority 一定是三选一，但选得对不对仍然是模型的判断。

**4. 服务端校验（今天的代码）**

- `Draft202012Validator.check_schema` 先检查 Schema 本身有没有写错，写在启动时。
- `iter_errors` 一次拿到**所有**错误，而不是遇到第一个就停；每个错误的 `path` 指出字段位置，`validator` 指出违反的规则（required、enum、additionalProperties、maxLength…）。
- 校验结果可以原样回传给模型让它修正，这就是第 123 天"校验失败重试"的输入。
- 前端类比：和用 ajv 校验接口返回、用 zod 校验表单是一回事，下周起我们主要用 Pydantic 生成 Schema，不手写。

**在 YokeAgent 里**：Agent 的"规划结果""运行总结""工具参数"都有 Schema；Schema 同时用于三件事：告诉模型格式、服务端校验、生成前端展示表单。

**面试这样答：**让模型稳定输出 JSON 我分三档：prompt 约束最不可靠；JSON Mode 只保证能解析；Structured Output 把 JSON Schema 交给模型服务，用约束解码保证输出符合 Schema，strict 模式要求每个对象关闭额外字段、所有字段都必填，可选字段用 null 联合类型表达。它保证格式但不保证内容正确，而且部分关键字各厂商支持不一，所以服务端一定用 jsonschema 或 Pydantic 再校验一次，把错误路径和规则回传给模型重试；不支持 strict 的厂商在网关层降级成 JSON Mode 加校验。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day64_json_schema.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 120        # 打开这一天
node study-days/day.js 120 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
uv run --no-project --python 3.12 --with jsonschema==4.26.0 python day64_json_schema.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 20 | `def strict_problems()` |

### 分段参考（共 7 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～2 行

```python
# JSON Schema 校验模型输出 + 检查 Schema 是否满足 OpenAI Structured Output 的 strict 要求
import json
```

#### 第 2 段 · 原文件第 4 行

```python
from jsonschema import Draft202012Validator
```

#### 第 3 段 · 原文件第 6～17 行

```python
# 让模型把需求拆成任务计划时要求的输出格式
PLAN_SCHEMA = {
    "type": "object",
    "properties": {
        "title": {"type": "string", "maxLength": 20},
        "priority": {"type": "string", "enum": ["low", "medium", "high"]},
        "steps": {"type": "array", "items": {"type": "string"}, "minItems": 1},
        "owner": {"type": ["string", "null"]},  # strict 模式下"可选"要写成"可以为 null"
    },
    "required": ["title", "priority", "steps", "owner"],
    "additionalProperties": False,
}
```

#### 第 4 段 · 原文件第 20～33 行

```python
def strict_problems(schema: dict, path: str = "$") -> list[str]:
    # strict 模式的两条硬规则：每个 object 都要关掉额外字段、所有字段都必须出现在 required 里
    probs = []
    if schema.get("type") == "object":
        if schema.get("additionalProperties") is not False:
            probs.append(f"{path} 没写 additionalProperties: false")
        missing = sorted(set(schema.get("properties", {})) - set(schema.get("required", [])))
        if missing:
            probs.append(f"{path} 有字段不在 required 里: {missing}")
        for k, sub in schema.get("properties", {}).items():
            probs += strict_problems(sub, f"{path}.{k}")
    if schema.get("type") == "array":
        probs += strict_problems(schema["items"], f"{path}[]")
    return probs
```

#### 第 5 段 · 原文件第 36～39 行

```python
Draft202012Validator.check_schema(PLAN_SCHEMA)  # Schema 本身写错会直接抛异常
print("PLAN_SCHEMA strict 检查:", strict_problems(PLAN_SCHEMA) or "通过")
loose = {"type": "object", "properties": {"a": {"type": "string"}, "b": {"type": "integer"}}, "required": ["a"]}
print("loose strict 检查:", strict_problems(loose))
```

#### 第 6 段 · 原文件第 41～56 行

```python
validator = Draft202012Validator(PLAN_SCHEMA)
replies = {
    "合格": '{"title": "接入 Redis", "priority": "high", "steps": ["加依赖", "写缓存"], "owner": null}',
    "多字段+枚举错": '{"title": "接入 Redis", "priority": "urgent", "steps": ["加依赖"], "owner": null, "eta": 3}',
    "缺字段+空数组+超长": '{"title": "一个超级超级超级超级超级超级超级超级长的标题", "priority": "low", "steps": []}',
    "不是 JSON": '好的，计划如下：1. 加依赖',
}
for name, text in replies.items():
    try:
        data = json.loads(text)
    except json.JSONDecodeError as e:
        print(f"[{name}] JSON 解析失败: 第 {e.colno} 列")
        continue
    errors = sorted(validator.iter_errors(data), key=lambda e: (list(e.path), e.validator))
    if not errors:
        print(f"[{name}] 通过 -> steps={data['steps']}")
```

#### 第 7 段 · 原文件第 57～59 行

```python
    for e in errors:  # path 指出哪个字段，validator 指出违反了哪条规则
        loc = "$" + "".join(f".{p}" for p in e.path)
        print(f"[{name}] 位置 {loc} 规则 {e.validator}: {e.message}")
```

### 参考输出（你的程序最后应该打印出这些）

```text
PLAN_SCHEMA strict 检查: 通过
loose strict 检查: ['$ 没写 additionalProperties: false', "$ 有字段不在 required 里: ['b']"]
[合格] 通过 -> steps=['加依赖', '写缓存']
[多字段+枚举错] 位置 $ 规则 additionalProperties: Additional properties are not allowed ('eta' was unexpected)
[多字段+枚举错] 位置 $.priority 规则 enum: 'urgent' is not one of ['low', 'medium', 'high']
[缺字段+空数组+超长] 位置 $ 规则 required: 'owner' is a required property
[缺字段+空数组+超长] 位置 $.steps 规则 minItems: [] should be non-empty
[缺字段+空数组+超长] 位置 $.title 规则 maxLength: '一个超级超级超级超级超级超级超级超级长的标题' is too long
[不是 JSON] JSON 解析失败: 第 1 列
```

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
loose = {"type": "object", "properties": {"a": {"type": "string"}, "b": {"type": "integer"}}, "required": ["a"]}
print(strict_problems(loose))
```

- A. []
- B. 只报缺 additionalProperties
- C. 报两条：缺 additionalProperties: false，b 不在 required 里

<details><summary>答案与解析</summary>

**正确答案：C**。strict 模式要求关闭额外字段，并且所有字段都必须在 required 里。

</details>

### 2. 看代码，猜输出

```python
# 回复里 priority 是 "urgent"，还多了 "eta": 3
for e in validator.iter_errors(data): print(e.validator)
```

- A. 只打印 enum
- B. 打印 additionalProperties 和 enum 两条
- C. 抛出 ValidationError

<details><summary>答案与解析</summary>

**正确答案：B**。iter_errors 返回所有错误，不会遇到第一个就停；validate() 才会直接抛第一个错误。

</details>

### 3. 先作答

JSON Mode（response_format={"type": "json_object"}）能保证什么？

- A. 字段完全符合 Schema
- B. 输出是能解析的 JSON，但字段和取值不保证
- C. 内容一定正确

<details><summary>答案与解析</summary>

**正确答案：B**。JSON Mode 只管语法；要保证结构用 Structured Output，要保证业务规则还得服务端校验。

</details>

### 4. 先作答

strict 模式下，一个"可以不填"的 owner 字段应该怎么写？

- A. 不放进 required
- B. 放进 required，type 写成 ["string", "null"]
- C. 加 "optional": true

<details><summary>答案与解析</summary>

**正确答案：B**。strict 要求所有字段必填，"可选"用允许 null 来表达。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. JSON Mode 和 Structured Output 的区别？</summary>

JSON Mode 只保证是合法 JSON；Structured Output 把 Schema 交给模型服务，用约束解码保证输出符合 Schema。

</details>

<details><summary>2. strict 模式对 Schema 有什么要求？</summary>

每个 object 写 additionalProperties: false；所有字段都在 required 里，可选字段用 null 联合类型。

</details>

<details><summary>3. 有了 Structured Output 为什么还要服务端校验？</summary>

它只保证格式不保证内容；部分关键字厂商不支持；换模型可能降级。服务端校验后把错误回传重试。

</details>

## 动手任务

在今天代码基础上：① 给 `PLAN_SCHEMA` 加一个嵌套字段 `risks`：对象数组，每项有 `level`（low / high）和 `desc`；② 让 `strict_problems` 能检查到嵌套对象，故意漏写一处 additionalProperties 验证它能报出 `$.risks[]`；③ 再写 2 条假回复覆盖新字段的错误。交付：代码 + 运行输出。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
今天学了 JSON Schema、JSON Mode 和 Structured Output，我写了一个 strict 规则检查器和 jsonschema 校验（粘贴代码）。请你扮演面试官，依次问我：约束解码的原理、strict 模式的限制、为什么还要服务端校验、国内模型不支持时怎么降级。一次一个问题，我答完你只指出漏洞，不要直接给答案。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 120 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day119](../Day119/README.md) ｜ [总目录](../INDEX.md) ｜ [Day121 →](../Day121/README.md)
