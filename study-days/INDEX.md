# 365 天总目录

> 每天一个文件夹，点进去就是当天的讲解、例子、练习文件和期望输出。
> 勾选框可以当作本地进度表；网页端的进度仍然在网站里。

## 阶段总览

| 阶段 | 周 | 天数 | 有代码 | 目标 |
| --- | --- | --- | --- | --- |
| P1 Python 后端基本盘 | 1–8 | 56 | 48 | 能独立写出带鉴权、数据库、缓存、异步任务的 FastAPI 服务，并部署上线 |
| P2 LLM 应用 × AI 全栈成型 | 9–16 | 56 | 48 | 流式对话、工具调用、模型网关、RAG 知识库和评测；第 16 周 AI 全栈 v1 上线，保底可投 AI 应用全栈岗 |
| P3 Agent 核心 | 17–26 | 70 | 60 | 手写 Agent Loop 和工具系统，掌握 MCP、LangGraph、Checkpoint、Memory、多 Agent；第 26 周开始投 2～3 家拿反馈 |
| P4 Agent 工程化 | 27–36 | 70 | 60 | 持久化执行、调度限流、沙箱与权限、Trace、评测回归、成本控制，从 Demo 变成平台 |
| P5 YokeDev × 系统设计 × 包装 | 37–44 | 56 | 48 | 做完 AI 研发 Agent，能白板设计 Agent 平台；第 40 周简历终版，开始正式投递 |
| P6 投递与面试 | 45–52 | 56 | 48 | 集中面试，按反馈补短板，拿到武汉 AI Agent 开发岗 offer |
| 年度总结 | 第 53 周 | 1 | 1 | 复盘全年、写一页纸总结和下一年计划 |

## P1 · Python 后端基本盘（第 1–8 周）

### 第 1 周 · Python 速通（对照 TS）（Day001–Day007）

- [ ] [Day001 · 2026-12-14 周一 · uv、虚拟环境与第一个 Python 项目](Day001/README.md) `课`｜代码 day01_hello.py
- [ ] [Day002 · 2026-12-15 周二 · 变量、类型与真假值：和 JS 不一样的坑](Day002/README.md) `课`｜代码 day02_truthy.py
- [ ] [Day003 · 2026-12-16 周三 · list / dict / set / tuple 与推导式](Day003/README.md) `课`｜代码 day03_collections.py
- [ ] [Day004 · 2026-12-17 周四 · 函数：默认参数陷阱、*args / **kwargs、作用域](Day004/README.md) `课`｜代码 day04_functions.py
- [ ] [Day005 · 2026-12-18 周五 · 模块、包与 import 机制](Day005/README.md) `课`｜代码 day05_modules.py
- [ ] [Day006 · 2026-12-19 周六 · 项目 M1：YokeAgent 仓库初始化](Day006/README.md) `项目`｜代码 cli.py
- [ ] [Day007 · 2026-12-20 周日 · 复盘日：Python 速通（对照 TS）（闭卷 + 模拟面试）](Day007/README.md) `复盘`｜无代码

### 第 2 周 · Python 进阶语法（Day008–Day014）

- [ ] [Day008 · 2026-12-21 周一 · 类、继承与 dataclass](Day008/README.md) `课`｜代码 day08_dataclass.py
- [ ] [Day009 · 2026-12-22 周二 · 魔术方法与鸭子类型](Day009/README.md) `课`｜代码 day09_dunder.py
- [ ] [Day010 · 2026-12-23 周三 · 迭代器与生成器 yield](Day010/README.md) `课`｜代码 day10_generator.py
- [ ] [Day011 · 2026-12-24 周四 · 闭包与装饰器](Day011/README.md) `课`｜代码 day11_decorator.py
- [ ] [Day012 · 2026-12-25 周五 · 上下文管理器 with 与异常体系](Day012/README.md) `课`｜代码 day12_context.py
- [ ] [Day013 · 2026-12-26 周六 · 项目 M2：领域模型：Agent、Task、Run、Step](Day013/README.md) `项目`｜代码 models.py
- [ ] [Day014 · 2026-12-27 周日 · 复盘日：Python 进阶语法（闭卷 + 模拟面试）](Day014/README.md) `复盘`｜无代码

### 第 3 周 · 类型系统与工程化（Day015–Day021）

- [ ] [Day015 · 2026-12-28 周一 · Type Hints 与 mypy / pyright](Day015/README.md) `课`｜代码 day15_type_hints.py
- [ ] [Day016 · 2026-12-29 周二 · 泛型、Protocol 与 TypedDict](Day016/README.md) `课`｜代码 day16_generics.py
- [ ] [Day017 · 2026-12-30 周三 · Pydantic v2：校验与序列化](Day017/README.md) `课`｜代码 day17_pydantic.py
- [ ] [Day018 · 2026-12-31 周四 · pytest：fixture、参数化与 mock](Day018/README.md) `课`｜代码 day18_pytest.py
- [ ] [Day019 · 2027-01-01 周五 · ruff、pre-commit 与项目规范](Day019/README.md) `课`｜代码 day19_ruff.py
- [ ] [Day020 · 2027-01-02 周六 · 项目 M3：配置校验：Agent 配置 Schema](Day020/README.md) `项目`｜代码 day20_agent_config.py
- [ ] [Day021 · 2027-01-03 周日 · 复盘日：类型系统与工程化（闭卷 + 模拟面试）](Day021/README.md) `复盘`｜无代码

### 第 4 周 · 并发与 asyncio（Day022–Day028）

- [ ] [Day022 · 2027-01-04 周一 · GIL、多线程与多进程](Day022/README.md) `课`｜代码 day22_gil.py
- [ ] [Day023 · 2027-01-05 周二 · asyncio 事件循环：对照 JS Event Loop](Day023/README.md) `课`｜代码 day23_event_loop.py
- [ ] [Day024 · 2027-01-06 周三 · async / await、Task 与 gather](Day024/README.md) `课`｜代码 day24_gather.py
- [ ] [Day025 · 2027-01-07 周四 · 超时、取消与 TaskGroup](Day025/README.md) `课`｜代码 day25_cancel.py
- [ ] [Day026 · 2027-01-08 周五 · Semaphore 并发上限与 httpx 异步请求](Day026/README.md) `课`｜代码 day26_semaphore_httpx.py
- [ ] [Day027 · 2027-01-09 周六 · 项目 M4：异步执行器原型](Day027/README.md) `项目`｜代码 day27_executor.py
- [ ] [Day028 · 2027-01-10 周日 · 复盘日：并发与 asyncio（闭卷 + 模拟面试）](Day028/README.md) `复盘`｜无代码

### 第 5 周 · FastAPI 入门（Day029–Day035）

- [ ] [Day029 · 2027-01-11 周一 · FastAPI 第一个接口与路由](Day029/README.md) `课`｜代码 day29_first_api.py
- [ ] [Day030 · 2027-01-12 周二 · 路径参数、查询参数、请求体与响应模型](Day030/README.md) `课`｜代码 day30_params_models.py
- [ ] [Day031 · 2027-01-13 周三 · 依赖注入 Depends](Day031/README.md) `课`｜代码 day31_depends.py
- [ ] [Day032 · 2027-01-14 周四 · 统一异常处理与中间件](Day032/README.md) `课`｜代码 day32_errors_middleware.py
- [ ] [Day033 · 2027-01-15 周五 · lifespan、CORS 与 OpenAPI 文档](Day033/README.md) `课`｜代码 day33_lifespan_cors.py
- [ ] [Day034 · 2027-01-16 周六 · 项目 M5：FastAPI 服务：Agent 与 Task 接口](Day034/README.md) `项目`｜代码 day34_m5_agent_api.py
- [ ] [Day035 · 2027-01-17 周日 · 复盘日：FastAPI 入门（闭卷 + 模拟面试）](Day035/README.md) `复盘`｜无代码

### 第 6 周 · PostgreSQL 与 ORM（Day036–Day042）

- [ ] [Day036 · 2027-01-18 周一 · PostgreSQL：建表、约束与 JSONB](Day036/README.md) `课`｜代码 day36_schema_json.py
- [ ] [Day037 · 2027-01-19 周二 · SQL：Join、聚合与窗口函数](Day037/README.md) `课`｜代码 day37_join_window.py
- [ ] [Day038 · 2027-01-20 周三 · 索引、EXPLAIN 与慢查询](Day038/README.md) `课`｜代码 day38_index_explain.py
- [ ] [Day039 · 2027-01-21 周四 · SQLAlchemy 2.0 异步 ORM](Day039/README.md) `课`｜代码 day39_async_orm.py
- [ ] [Day040 · 2027-01-22 周五 · Alembic 迁移与事务](Day040/README.md) `课`｜代码 day40_migrate_tx.py
- [ ] [Day041 · 2027-01-23 周六 · 项目 M6：接入 PostgreSQL](Day041/README.md) `项目`｜代码 day41_m6_models.py
- [ ] [Day042 · 2027-01-24 周日 · 复盘日：PostgreSQL 与 ORM（闭卷 + 模拟面试）](Day042/README.md) `复盘`｜无代码

### 第 7 周 · 鉴权与 Redis（Day043–Day049）

- [ ] [Day043 · 2027-01-25 周一 · JWT 签发与校验](Day043/README.md) `课`｜代码 day43_jwt_hs256.py
- [ ] [Day044 · 2027-01-26 周二 · RBAC 权限与多租户数据隔离](Day044/README.md) `课`｜代码 day44_rbac_tenant.py
- [ ] [Day045 · 2027-01-27 周三 · Redis 数据结构与缓存](Day045/README.md) `课`｜代码 day45_redis_sim.py
- [ ] [Day046 · 2027-01-28 周四 · 缓存穿透、击穿、雪崩与一致性](Day046/README.md) `课`｜代码 day46_cache_problems.py
- [ ] [Day047 · 2027-01-29 周五 · Redis 分布式锁与限流](Day047/README.md) `课`｜代码 day47_lock_ratelimit.py
- [ ] [Day048 · 2027-01-30 周六 · 项目 M7：用户、JWT 与 RBAC](Day048/README.md) `项目`｜代码 day48_m7_auth.py
- [ ] [Day049 · 2027-01-31 周日 · 复盘日：鉴权与 Redis（闭卷 + 模拟面试）](Day049/README.md) `复盘`｜无代码

### 第 8 周 · 异步任务与部署（Day050–Day056）

- [ ] [Day050 · 2027-02-01 周一 · 任务队列：Celery 与 arq 选型](Day050/README.md) `课`｜代码 day50_task_queue.py
- [ ] [Day051 · 2027-02-02 周二 · 任务重试、幂等与死信](Day051/README.md) `课`｜代码 day51_retry_dlq.py
- [ ] [Day052 · 2027-02-03 周三 · Dockerfile 与 docker compose](Day052/README.md) `课`｜代码 day52_docker_check.py
- [ ] [Day053 · 2027-02-04 周四 · Linux 常用命令与 Nginx 反向代理](Day053/README.md) `课`｜代码 day53_nginx_log.py
- [ ] [Day054 · 2027-02-05 周五 · GitHub Actions CI 与部署到 ECS](Day054/README.md) `课`｜代码 day54_smoke_check.py
- [ ] [Day055 · 2027-02-06 周六 · 项目 M8：异步任务 + 部署上线](Day055/README.md) `项目`｜代码 day55_task_state.py
- [ ] [Day056 · 2027-02-07 周日 · 复盘日：异步任务与部署（闭卷 + 模拟面试）](Day056/README.md) `复盘`｜无代码

## P2 · LLM 应用 × AI 全栈成型（第 9–16 周）

### 第 9 周 · LLM 基础原理（Day057–Day063）

- [ ] [Day057 · 2027-02-08 周一 · Transformer、Token 与上下文窗口](Day057/README.md) `课`｜代码 day57_mini_bpe.py
- [ ] [Day058 · 2027-02-09 周二 · 采样参数与幻觉](Day058/README.md) `课`｜代码 day58_sampling.py
- [ ] [Day059 · 2027-02-10 周三 · Prompt 工程：角色、示例与分隔符](Day059/README.md) `课`｜代码 day59_prompt_builder.py
- [ ] [Day060 · 2027-02-11 周四 · Chat Completions API 与多轮消息](Day060/README.md) `课`｜代码 day60_chat_multiturn.py
- [ ] [Day061 · 2027-02-12 周五 · 流式输出：SSE 协议与前端渲染](Day061/README.md) `课`｜代码 day61_sse_parser.py
- [ ] [Day062 · 2027-02-13 周六 · 项目 M9：流式对话接口](Day062/README.md) `项目`｜代码 day62_m9_stream_chat.py
- [ ] [Day063 · 2027-02-14 周日 · 复盘日：LLM 基础原理（闭卷 + 模拟面试）](Day063/README.md) `复盘`｜无代码

### 第 10 周 · 结构化输出与工具调用（Day064–Day070）

- [ ] [Day064 · 2027-02-15 周一 · JSON Schema 与 Structured Output](Day064/README.md) `课`｜代码 day64_json_schema.py
- [ ] [Day065 · 2027-02-16 周二 · Tool Calling 完整调用链](Day065/README.md) `课`｜代码 day65_tool_calling.py
- [ ] [Day066 · 2027-02-17 周三 · 并行工具调用与错误回传](Day066/README.md) `课`｜代码 day66_parallel_tools.py
- [ ] [Day067 · 2027-02-18 周四 · Pydantic 生成 Schema 与校验失败重试](Day067/README.md) `课`｜代码 day67_pydantic_retry.py
- [ ] [Day068 · 2027-02-19 周五 · Token 计数与成本计算](Day068/README.md) `课`｜代码 day68_token_cost.py
- [ ] [Day069 · 2027-02-20 周六 · 项目 M10：工具调用](Day069/README.md) `项目`｜代码 day69_m10_tools.py
- [ ] [Day070 · 2027-02-21 周日 · 复盘日：结构化输出与工具调用（闭卷 + 模拟面试）](Day070/README.md) `复盘`｜无代码

### 第 11 周 · 模型网关（Day071–Day077）

- [ ] [Day071 · 2027-02-22 周一 · OpenAI 兼容协议与多厂商适配](Day071/README.md) `课`｜代码 day71_adapters.py
- [ ] [Day072 · 2027-02-23 周二 · 超时、重试与指数退避](Day072/README.md) `课`｜代码 day72_retry.py
- [ ] [Day073 · 2027-02-24 周三 · Fallback 与模型路由](Day073/README.md) `课`｜代码 day73_fallback.py
- [ ] [Day074 · 2027-02-25 周四 · Prompt 缓存与语义缓存](Day074/README.md) `课`｜代码 day74_cache.py
- [ ] [Day075 · 2027-02-26 周五 · 用量统计、配额与限流](Day075/README.md) `课`｜代码 day75_quota.py
- [ ] [Day076 · 2027-02-27 周六 · 项目 M11：模型网关](Day076/README.md) `项目`｜代码 day76_m11_gateway.py
- [ ] [Day077 · 2027-02-28 周日 · 复盘日：模型网关（闭卷 + 模拟面试）](Day077/README.md) `复盘`｜无代码

### 第 12 周 · Embedding 与向量检索（Day078–Day084）

- [ ] [Day078 · 2027-03-01 周一 · Embedding 原理与相似度](Day078/README.md) `课`｜代码 day78_embedding.py
- [ ] [Day079 · 2027-03-02 周二 · pgvector：存储与 HNSW / IVFFlat 索引](Day079/README.md) `课`｜代码 day79_ann.py
- [ ] [Day080 · 2027-03-03 周三 · 关键词检索：BM25 与全文检索](Day080/README.md) `课`｜代码 day80_bm25.py
- [ ] [Day081 · 2027-03-04 周四 · 混合检索与 RRF 融合](Day081/README.md) `课`｜代码 day81_rrf.py
- [ ] [Day082 · 2027-03-05 周五 · Rerank 重排](Day082/README.md) `课`｜代码 day82_rerank.py
- [ ] [Day083 · 2027-03-06 周六 · 项目 M12：向量检索服务](Day083/README.md) `项目`｜代码 day83_m12_hybrid.py
- [ ] [Day084 · 2027-03-07 周日 · 复盘日：Embedding 与向量检索（闭卷 + 模拟面试）](Day084/README.md) `复盘`｜无代码

### 第 13 周 · RAG 工程（Day085–Day091）

- [ ] [Day085 · 2027-03-08 周一 · 文档解析：PDF、Word、Markdown](Day085/README.md) `课`｜代码 day85_parse_docs.py
- [ ] [Day086 · 2027-03-09 周二 · 切片策略：固定长度、语义与父子块](Day086/README.md) `课`｜代码 day86_chunking.py
- [ ] [Day087 · 2027-03-10 周三 · 元数据过滤与多租户知识库](Day087/README.md) `课`｜代码 day87_metadata_filter.py
- [ ] [Day088 · 2027-03-11 周四 · 查询改写与多路召回](Day088/README.md) `课`｜代码 day88_rewrite_multi_recall.py
- [ ] [Day089 · 2027-03-12 周五 · 引用来源与答案溯源](Day089/README.md) `课`｜代码 day89_citations.py
- [ ] [Day090 · 2027-03-13 周六 · 项目 M13：知识库 RAG](Day090/README.md) `项目`｜代码 day90_m13_kb_rag.py
- [ ] [Day091 · 2027-03-14 周日 · 复盘日：RAG 工程（闭卷 + 模拟面试）](Day091/README.md) `复盘`｜无代码

### 第 14 周 · RAG 评测与优化（Day092–Day098）

- [ ] [Day092 · 2027-03-15 周一 · 评测集怎么建](Day092/README.md) `课`｜代码 day92_build_evalset.py
- [ ] [Day093 · 2027-03-16 周二 · 召回率、MRR 与命中率](Day093/README.md) `课`｜代码 day93_retrieval_metrics.py
- [ ] [Day094 · 2027-03-17 周三 · 忠实度与答案相关性：LLM-as-Judge](Day094/README.md) `课`｜代码 day94_llm_judge.py
- [ ] [Day095 · 2027-03-18 周四 · RAG 常见失败模式与排查](Day095/README.md) `课`｜代码 day95_rag_diagnose.py
- [ ] [Day096 · 2027-03-19 周五 · GraphRAG 与 Agentic RAG 概览](Day096/README.md) `课`｜代码 day96_graph_agentic_rag.py
- [ ] [Day097 · 2027-03-20 周六 · 项目 M14：RAG 评测报告](Day097/README.md) `项目`｜代码 day97_m14_eval_report.py
- [ ] [Day098 · 2027-03-21 周日 · 复盘日：RAG 评测与优化（闭卷 + 模拟面试）](Day098/README.md) `复盘`｜无代码

### 第 15 周 · 多轮对话与上下文工程（Day099–Day105）

- [ ] [Day099 · 2027-03-22 周一 · 会话存储与消息裁剪](Day099/README.md) `课`｜代码 day99_session_trim.py
- [ ] [Day100 · 2027-03-23 周二 · 上下文压缩与摘要](Day100/README.md) `课`｜代码 day100_summary_compress.py
- [ ] [Day101 · 2027-03-24 周三 · Context Engineering 原则](Day101/README.md) `课`｜代码 day101_context_builder.py
- [ ] [Day102 · 2027-03-25 周四 · 提示注入与内容安全](Day102/README.md) `课`｜代码 day102_prompt_injection.py
- [ ] [Day103 · 2027-03-26 周五 · 前端：流式渲染、Markdown 与停止生成](Day103/README.md) `课`｜代码 day103_stream_stop.mjs
- [ ] [Day104 · 2027-03-27 周六 · 项目 M15：多轮对话管理](Day104/README.md) `项目`｜代码 day104_m15_conversation.py
- [ ] [Day105 · 2027-03-28 周日 · 复盘日：多轮对话与上下文工程（闭卷 + 模拟面试）](Day105/README.md) `复盘`｜无代码

### 第 16 周 · AI 全栈整合（Day106–Day112）

- [ ] [Day106 · 2027-03-29 周一 · React + FastAPI 流式全链路](Day106/README.md) `课`｜代码 day106_fastapi_stream.py
- [ ] [Day107 · 2027-03-30 周二 · 文件上传与异步解析任务](Day107/README.md) `课`｜代码 day107_upload_parse.py
- [ ] [Day108 · 2027-03-31 周三 · AI 应用的错误处理与降级体验](Day108/README.md) `课`｜代码 day108_degrade.py
- [ ] [Day109 · 2027-04-01 周四 · 首 Token 时延与吞吐](Day109/README.md) `课`｜代码 day109_ttft_throughput.py
- [ ] [Day110 · 2027-04-02 周五 · AI 全栈面试串讲](Day110/README.md) `课`｜代码 day110_request_trace.py
- [ ] [Day111 · 2027-04-03 周六 · 项目 M16：AI 全栈 v1 上线](Day111/README.md) `项目`｜代码 day111_smoke.py
- [ ] [Day112 · 2027-04-04 周日 · 复盘日：AI 全栈整合（闭卷 + 模拟面试）](Day112/README.md) `复盘`｜无代码

## P3 · Agent 核心（第 17–26 周）

### 第 17 周 · Agent 入门（Day113–Day119）

- [ ] [Day113 · 2027-04-05 周一 · Agent 和普通 LLM 调用的区别](Day113/README.md) `课`｜代码 day113_llm_vs_agent.py
- [ ] [Day114 · 2027-04-06 周二 · ReAct：推理与行动循环](Day114/README.md) `课`｜代码 day114_react.py
- [ ] [Day115 · 2027-04-07 周三 · 手写 Agent Loop（上）：最小循环](Day115/README.md) `课`｜代码 day115_agent_loop.py
- [ ] [Day116 · 2027-04-08 周四 · 手写 Agent Loop（下）：步数、预算与超时](Day116/README.md) `课`｜代码 day116_limits.py
- [ ] [Day117 · 2027-04-09 周五 · Agent 失败模式：死循环、幻觉工具、参数错误](Day117/README.md) `课`｜代码 day117_failures.py
- [ ] [Day118 · 2027-04-10 周六 · 项目 M17：手写 Agent Loop](Day118/README.md) `项目`｜代码 day118_m17_runtime.py
- [ ] [Day119 · 2027-04-11 周日 · 复盘日：Agent 入门（闭卷 + 模拟面试）](Day119/README.md) `复盘`｜无代码

### 第 18 周 · 工具系统（Day120–Day126）

- [ ] [Day120 · 2027-04-12 周一 · Tool Registry 设计](Day120/README.md) `课`｜代码 day120_registry.py
- [ ] [Day121 · 2027-04-13 周二 · 工具参数校验与错误回传](Day121/README.md) `课`｜代码 day121_validate.py
- [ ] [Day122 · 2027-04-14 周三 · 工具执行超时与重试](Day122/README.md) `课`｜代码 day122_timeout_retry.py
- [ ] [Day123 · 2027-04-15 周四 · 工具权限分级与人工确认](Day123/README.md) `课`｜代码 day123_permission.py
- [ ] [Day124 · 2027-04-16 周五 · 工具结果裁剪与上下文预算](Day124/README.md) `课`｜代码 day124_truncate.py
- [ ] [Day125 · 2027-04-17 周六 · 项目 M18：Tool Registry](Day125/README.md) `项目`｜代码 day125_m18_registry.py
- [ ] [Day126 · 2027-04-18 周日 · 复盘日：工具系统（闭卷 + 模拟面试）](Day126/README.md) `复盘`｜无代码

### 第 19 周 · MCP（Day127–Day133）

- [ ] [Day127 · 2027-04-19 周一 · MCP 协议：Host / Client / Server](Day127/README.md) `课`｜代码 day127_mcp_wire.py
- [ ] [Day128 · 2027-04-20 周二 · Tools、Resources 与 Prompts](Day128/README.md) `课`｜代码 day128_primitives.py
- [ ] [Day129 · 2027-04-21 周三 · 用 Python SDK 写 MCP Server](Day129/README.md) `课`｜代码 day129_mcp_server.py
- [ ] [Day130 · 2027-04-22 周四 · MCP Client 接入 Agent](Day130/README.md) `课`｜代码 day130_mcp_agent.py
- [ ] [Day131 · 2027-04-23 周五 · 传输方式与鉴权：stdio / Streamable HTTP](Day131/README.md) `课`｜代码 day131_transports.py
- [ ] [Day132 · 2027-04-24 周六 · 项目 M19：MCP Server 与 Client](Day132/README.md) `项目`｜代码 day132_m19.py
- [ ] [Day133 · 2027-04-25 周日 · 复盘日：MCP（闭卷 + 模拟面试）](Day133/README.md) `复盘`｜无代码

### 第 20 周 · LangGraph（上）（Day134–Day140）

- [ ] [Day134 · 2027-04-26 周一 · 为什么需要状态图](Day134/README.md) `课`｜代码 day134_why_graph.py
- [ ] [Day135 · 2027-04-27 周二 · StateGraph：State、Node 与 Edge](Day135/README.md) `课`｜代码 day135_stategraph.py
- [ ] [Day136 · 2027-04-28 周三 · 条件边与循环](Day136/README.md) `课`｜代码 day136_conditional.py
- [ ] [Day137 · 2027-04-29 周四 · Reducer 与状态合并](Day137/README.md) `课`｜代码 day137_reducer.py
- [ ] [Day138 · 2027-04-30 周五 · 工具调用节点](Day138/README.md) `课`｜代码 day138_toolnode.py
- [ ] [Day139 · 2027-05-01 周六 · 项目 M20：用 LangGraph 重写 Runtime](Day139/README.md) `项目`｜代码 day139_m20_runtime.py
- [ ] [Day140 · 2027-05-02 周日 · 复盘日：LangGraph（上）（闭卷 + 模拟面试）](Day140/README.md) `复盘`｜无代码

### 第 21 周 · LangGraph（下）（Day141–Day147）

- [ ] [Day141 · 2027-05-03 周一 · Checkpoint 与持久化](Day141/README.md) `课`｜代码 day141_checkpoint_sqlite.py
- [ ] [Day142 · 2027-05-04 周二 · Human-in-the-loop：interrupt 与恢复](Day142/README.md) `课`｜代码 day142_interrupt_approval.py
- [ ] [Day143 · 2027-05-05 周三 · 子图与模块化](Day143/README.md) `课`｜代码 day143_subgraph.py
- [ ] [Day144 · 2027-05-06 周四 · 流式事件输出](Day144/README.md) `课`｜代码 day144_stream_events.py
- [ ] [Day145 · 2027-05-07 周五 · 时间旅行与状态回放](Day145/README.md) `课`｜代码 day145_time_travel.py
- [ ] [Day146 · 2027-05-08 周六 · 项目 M21：可暂停、可恢复的 Agent](Day146/README.md) `项目`｜代码 day146_m21_resumable.py
- [ ] [Day147 · 2027-05-09 周日 · 复盘日：LangGraph（下）（闭卷 + 模拟面试）](Day147/README.md) `复盘`｜无代码

### 第 22 周 · Agent Memory（Day148–Day154）

- [ ] [Day148 · 2027-05-10 周一 · 短期记忆：会话状态](Day148/README.md) `课`｜代码 day148_session_memory.py
- [ ] [Day149 · 2027-05-11 周二 · 长期记忆：语义、情景与程序记忆](Day149/README.md) `课`｜代码 day149_long_term_memory.py
- [ ] [Day150 · 2027-05-12 周三 · 记忆写入策略与遗忘](Day150/README.md) `课`｜代码 day150_write_and_forget.py
- [ ] [Day151 · 2027-05-13 周四 · 用户画像与个性化](Day151/README.md) `课`｜代码 day151_user_profile.py
- [ ] [Day152 · 2027-05-14 周五 · 记忆的隐私与权限](Day152/README.md) `课`｜代码 day152_memory_privacy.py
- [ ] [Day153 · 2027-05-15 周六 · 项目 M22：Agent Memory](Day153/README.md) `项目`｜代码 day153_m22_memory_service.py
- [ ] [Day154 · 2027-05-16 周日 · 复盘日：Agent Memory（闭卷 + 模拟面试）](Day154/README.md) `复盘`｜无代码

### 第 23 周 · 规划与反思（Day155–Day161）

- [ ] [Day155 · 2027-05-17 周一 · Plan-and-Execute](Day155/README.md) `课`｜代码 day155_plan_execute.py
- [ ] [Day156 · 2027-05-18 周二 · 任务分解与依赖图](Day156/README.md) `课`｜代码 day156_task_dag.py
- [ ] [Day157 · 2027-05-19 周三 · Reflection 与自我修正](Day157/README.md) `课`｜代码 day157_reflection.py
- [ ] [Day158 · 2027-05-20 周四 · Evaluator：结果验证](Day158/README.md) `课`｜代码 day158_evaluator.py
- [ ] [Day159 · 2027-05-21 周五 · Workflow 还是 Agent：什么时候不用 Agent](Day159/README.md) `课`｜代码 day159_workflow_or_agent.py
- [ ] [Day160 · 2027-05-22 周六 · 项目 M23：Planner + Evaluator](Day160/README.md) `项目`｜代码 day160_m23_planner_evaluator.py
- [ ] [Day161 · 2027-05-23 周日 · 复盘日：规划与反思（闭卷 + 模拟面试）](Day161/README.md) `复盘`｜无代码

### 第 24 周 · Multi-Agent 模式（Day162–Day168）

- [ ] [Day162 · 2027-05-24 周一 · Supervisor 模式](Day162/README.md) `课`｜代码 day162_supervisor.py
- [ ] [Day163 · 2027-05-25 周二 · Handoff 与路由](Day163/README.md) `课`｜代码 day163_handoff.py
- [ ] [Day164 · 2027-05-26 周三 · Planner / Executor / Reviewer](Day164/README.md) `课`｜代码 day164_planner_executor_reviewer.py
- [ ] [Day165 · 2027-05-27 周四 · Agent 间通信与共享状态](Day165/README.md) `课`｜代码 day165_shared_state.py
- [ ] [Day166 · 2027-05-28 周五 · 多 Agent 的成本与稳定性取舍](Day166/README.md) `课`｜代码 day166_cost_stability.py
- [ ] [Day167 · 2027-05-29 周六 · 项目 M24：Multi-Agent 协作](Day167/README.md) `项目`｜代码 day167_m24_multi_agent.py
- [ ] [Day168 · 2027-05-30 周日 · 复盘日：Multi-Agent 模式（闭卷 + 模拟面试）](Day168/README.md) `复盘`｜无代码

### 第 25 周 · Agent SDK 与生态（Day169–Day175）

- [ ] [Day169 · 2027-05-31 周一 · OpenAI Agents SDK](Day169/README.md) `课`｜代码 day169_agents_sdk.py
- [ ] [Day170 · 2027-06-01 周二 · Claude Agent SDK 与 Skills](Day170/README.md) `课`｜代码 day170_skills.py
- [ ] [Day171 · 2027-06-02 周三 · LangGraph 与自研 Runtime 怎么选](Day171/README.md) `课`｜代码 day171_runtime_choice.py
- [ ] [Day172 · 2027-06-03 周四 · A2A 协议概览](Day172/README.md) `课`｜代码 day172_a2a.py
- [ ] [Day173 · 2027-06-04 周五 · 读源码：开源 Coding Agent 的主循环](Day173/README.md) `课`｜代码 day173_coding_loop.py
- [ ] [Day174 · 2027-06-05 周六 · 项目 M25：技术选型文档](Day174/README.md) `项目`｜代码 day174_adr_score.py
- [ ] [Day175 · 2027-06-06 周日 · 复盘日：Agent SDK 与生态（闭卷 + 模拟面试）](Day175/README.md) `复盘`｜无代码

### 第 26 周 · Agent 核心面试串讲（Day176–Day182）

- [ ] [Day176 · 2027-06-07 周一 · Agent 基础高频题](Day176/README.md) `课`｜代码 day176_agent_basics.py
- [ ] [Day177 · 2027-06-08 周二 · 工具与 MCP 高频题](Day177/README.md) `课`｜代码 day177_mcp_gateway.py
- [ ] [Day178 · 2027-06-09 周三 · LangGraph 与状态管理高频题](Day178/README.md) `课`｜代码 day178_langgraph_points.py
- [ ] [Day179 · 2027-06-10 周四 · Memory 与 RAG 结合高频题](Day179/README.md) `课`｜代码 day179_memory_rag.py
- [ ] [Day180 · 2027-06-11 周五 · 半年复盘：把 Agent Runtime 讲清楚](Day180/README.md) `课`｜代码 day180_runtime.py
- [ ] [Day181 · 2027-06-12 周六 · 项目 M26：Agent 平台 v2 上线 + 半年复盘](Day181/README.md) `项目`｜代码 day181_smoke.py
- [ ] [Day182 · 2027-06-13 周日 · 复盘日：Agent 核心面试串讲（闭卷 + 模拟面试）](Day182/README.md) `复盘`｜无代码

## P4 · Agent 工程化（第 27–36 周）

### 第 27 周 · 持久化执行（Day183–Day189）

- [ ] [Day183 · 2027-06-14 周一 · 长任务的问题：崩溃、重启与超时](Day183/README.md) `课`｜代码 day183_long_task.py
- [ ] [Day184 · 2027-06-15 周二 · 任务状态机设计](Day184/README.md) `课`｜代码 day184_state_machine.py
- [ ] [Day185 · 2027-06-16 周三 · 断点续跑与幂等键](Day185/README.md) `课`｜代码 day185_resume_idempotency.py
- [ ] [Day186 · 2027-06-17 周四 · Temporal：Workflow 与 Activity](Day186/README.md) `课`｜代码 day186_temporal_replay.py
- [ ] [Day187 · 2027-06-18 周五 · 事件溯源与执行日志](Day187/README.md) `课`｜代码 day187_event_sourcing.py
- [ ] [Day188 · 2027-06-19 周六 · 项目 M27：任务状态机与断点续跑](Day188/README.md) `项目`｜代码 day188_m27_lease.py
- [ ] [Day189 · 2027-06-20 周日 · 复盘日：持久化执行（闭卷 + 模拟面试）](Day189/README.md) `复盘`｜无代码

### 第 28 周 · 并发与调度（Day190–Day196）

- [ ] [Day190 · 2027-06-21 周一 · 任务队列与 Worker 池](Day190/README.md) `课`｜代码 day190_worker_pool.py
- [ ] [Day191 · 2027-06-22 周二 · 并发控制与公平调度](Day191/README.md) `课`｜代码 day191_fair_scheduler.py
- [ ] [Day192 · 2027-06-23 周三 · 模型 API 限流与令牌桶](Day192/README.md) `课`｜代码 day192_token_bucket.py
- [ ] [Day193 · 2027-06-24 周四 · 优先级、取消与超时传播](Day193/README.md) `课`｜代码 day193_priority_cancel.py
- [ ] [Day194 · 2027-06-25 周五 · 背压与过载保护](Day194/README.md) `课`｜代码 day194_backpressure.py
- [ ] [Day195 · 2027-06-26 周六 · 项目 M28：调度与限流](Day195/README.md) `项目`｜代码 day195_m28_scheduler.py
- [ ] [Day196 · 2027-06-27 周日 · 复盘日：并发与调度（闭卷 + 模拟面试）](Day196/README.md) `复盘`｜无代码

### 第 29 周 · 安全与沙箱（Day197–Day203）

- [ ] [Day197 · 2027-06-28 周一 · Agent 威胁模型](Day197/README.md) `课`｜代码 day197_threat_model.py
- [ ] [Day198 · 2027-06-29 周二 · 间接提示注入与防御](Day198/README.md) `课`｜代码 day198_indirect_injection.py
- [ ] [Day199 · 2027-06-30 周三 · Docker 沙箱与资源限制](Day199/README.md) `课`｜代码 day199_sandbox_limits.py
- [ ] [Day200 · 2027-07-01 周四 · 文件系统与网络隔离](Day200/README.md) `课`｜代码 day200_fs_net_isolation.py
- [ ] [Day201 · 2027-07-02 周五 · 密钥管理与审计日志](Day201/README.md) `课`｜代码 day201_secrets_audit.py
- [ ] [Day202 · 2027-07-03 周六 · 项目 M29：Docker 沙箱](Day202/README.md) `项目`｜代码 day202_m29_sandbox.py
- [ ] [Day203 · 2027-07-04 周日 · 复盘日：安全与沙箱（闭卷 + 模拟面试）](Day203/README.md) `复盘`｜无代码

### 第 30 周 · 可观测性（Day204–Day210）

- [ ] [Day204 · 2027-07-05 周一 · Trace、Span 与 OpenTelemetry](Day204/README.md) `课`｜代码 day204_otel_spans.py
- [ ] [Day205 · 2027-07-06 周二 · Langfuse 接入](Day205/README.md) `课`｜代码 day205_langfuse_mapping.py
- [ ] [Day206 · 2027-07-07 周三 · Token 与成本看板](Day206/README.md) `课`｜代码 day206_cost_board.py
- [ ] [Day207 · 2027-07-08 周四 · 日志、指标与告警](Day207/README.md) `课`｜代码 day207_logs_metrics_alerts.py
- [ ] [Day208 · 2027-07-09 周五 · 执行回放](Day208/README.md) `课`｜代码 day208_replay.py
- [ ] [Day209 · 2027-07-10 周六 · 项目 M30：全链路 Trace](Day209/README.md) `项目`｜代码 day209_m30_trace.py
- [ ] [Day210 · 2027-07-11 周日 · 复盘日：可观测性（闭卷 + 模拟面试）](Day210/README.md) `复盘`｜无代码

### 第 31 周 · Agent 评测（Day211–Day217）

- [ ] [Day211 · 2027-07-12 周一 · 为什么 Agent 难评测](Day211/README.md) `课`｜代码 day211_why_hard.py
- [ ] [Day212 · 2027-07-13 周二 · 离线评测集与任务成功率](Day212/README.md) `课`｜代码 day212_offline_eval.py
- [ ] [Day213 · 2027-07-14 周三 · 轨迹评测：工具选择与步骤](Day213/README.md) `课`｜代码 day213_trajectory.py
- [ ] [Day214 · 2027-07-15 周四 · 回归测试与 CI 集成](Day214/README.md) `课`｜代码 day214_regression_gate.py
- [ ] [Day215 · 2027-07-16 周五 · 在线评测与 A/B 实验](Day215/README.md) `课`｜代码 day215_ab_test.py
- [ ] [Day216 · 2027-07-17 周六 · 项目 M31：Agent 评测流水线](Day216/README.md) `项目`｜代码 day216_m31_eval_pipeline.py
- [ ] [Day217 · 2027-07-18 周日 · 复盘日：Agent 评测（闭卷 + 模拟面试）](Day217/README.md) `复盘`｜无代码

### 第 32 周 · 实时通信与前端（Day218–Day224）

- [ ] [Day218 · 2027-07-19 周一 · SSE 还是 WebSocket](Day218/README.md) `课`｜代码 day218_sse_wire.py
- [ ] [Day219 · 2027-07-20 周二 · Agent 事件协议设计](Day219/README.md) `课`｜代码 day219_event_protocol.py
- [ ] [Day220 · 2027-07-21 周三 · 断线重连与事件补发](Day220/README.md) `课`｜代码 day220_resume.py
- [ ] [Day221 · 2027-07-22 周四 · 执行过程可视化（React）](Day221/README.md) `课`｜代码 day221_run_view_reducer.mjs
- [ ] [Day222 · 2027-07-23 周五 · 人工审批交互设计](Day222/README.md) `课`｜代码 day222_approval_api.py
- [ ] [Day223 · 2027-07-24 周六 · 项目 M32：执行过程可视化](Day223/README.md) `项目`｜代码 day223_m32_live_run.mjs
- [ ] [Day224 · 2027-07-25 周日 · 复盘日：实时通信与前端（闭卷 + 模拟面试）](Day224/README.md) `复盘`｜无代码

### 第 33 周 · 版本与配置管理（Day225–Day231）

- [ ] [Day225 · 2027-07-26 周一 · Prompt 版本管理](Day225/README.md) `课`｜代码 day225_prompt_versions.py
- [ ] [Day226 · 2027-07-27 周二 · Agent 配置与灰度发布](Day226/README.md) `课`｜代码 day226_canary.py
- [ ] [Day227 · 2027-07-28 周三 · 模型升级的回归风险](Day227/README.md) `课`｜代码 day227_model_regression.py
- [ ] [Day228 · 2027-07-29 周四 · 多租户配置隔离](Day228/README.md) `课`｜代码 day228_tenant_config.py
- [ ] [Day229 · 2027-07-30 周五 · Feature Flag 与回滚](Day229/README.md) `课`｜代码 day229_flags_rollback.py
- [ ] [Day230 · 2027-07-31 周六 · 项目 M33：Prompt 与配置版本管理](Day230/README.md) `项目`｜代码 day230_m33_config_registry.py
- [ ] [Day231 · 2027-08-01 周日 · 复盘日：版本与配置管理（闭卷 + 模拟面试）](Day231/README.md) `复盘`｜无代码

### 第 34 周 · 性能与成本（Day232–Day238）

- [ ] [Day232 · 2027-08-02 周一 · Agent 时延拆解](Day232/README.md) `课`｜代码 day232_latency_breakdown.py
- [ ] [Day233 · 2027-08-03 周二 · 并行工具调用与推测执行](Day233/README.md) `课`｜代码 day233_parallel_speculative.py
- [ ] [Day234 · 2027-08-04 周三 · 上下文压缩与缓存命中](Day234/README.md) `课`｜代码 day234_prompt_cache.py
- [ ] [Day235 · 2027-08-05 周四 · 小模型路由](Day235/README.md) `课`｜代码 day235_model_routing.py
- [ ] [Day236 · 2027-08-06 周五 · 成本预算与熔断](Day236/README.md) `课`｜代码 day236_budget_breaker.py
- [ ] [Day237 · 2027-08-07 周六 · 项目 M34：性能与成本优化](Day237/README.md) `项目`｜代码 day237_m34_perf_cost.py
- [ ] [Day238 · 2027-08-08 周日 · 复盘日：性能与成本（闭卷 + 模拟面试）](Day238/README.md) `复盘`｜无代码

### 第 35 周 · Coding Agent 原理（Day239–Day245）

- [ ] [Day239 · 2027-08-09 周一 · Coding Agent 架构：读、改、跑、验](Day239/README.md) `课`｜代码 day239_coding_loop.py
- [ ] [Day240 · 2027-08-10 周二 · 代码检索：AST、ripgrep 与 Repo Map](Day240/README.md) `课`｜代码 day240_repo_map.py
- [ ] [Day241 · 2027-08-11 周三 · 文件编辑：diff / patch 策略](Day241/README.md) `课`｜代码 day241_patch.py
- [ ] [Day242 · 2027-08-12 周四 · 测试驱动的修复循环](Day242/README.md) `课`｜代码 day242_fix_loop.py
- [ ] [Day243 · 2027-08-13 周五 · Git 分支隔离与 worktree](Day243/README.md) `课`｜代码 day243_worktree.py
- [ ] [Day244 · 2027-08-14 周六 · 项目 M35：Coding Agent 工具集](Day244/README.md) `项目`｜代码 day244_m35_tools.py
- [ ] [Day245 · 2027-08-15 周日 · 复盘日：Coding Agent 原理（闭卷 + 模拟面试）](Day245/README.md) `复盘`｜无代码

### 第 36 周 · Agent 工程化面试串讲（Day246–Day252）

- [ ] [Day246 · 2027-08-16 周一 · 持久化执行与幂等高频题](Day246/README.md) `课`｜代码 day246_durable.py
- [ ] [Day247 · 2027-08-17 周二 · 并发与限流高频题](Day247/README.md) `课`｜代码 day247_rate_limit.py
- [ ] [Day248 · 2027-08-18 周三 · 安全与沙箱高频题](Day248/README.md) `课`｜代码 day248_guard.py
- [ ] [Day249 · 2027-08-19 周四 · 可观测与评测高频题](Day249/README.md) `课`｜代码 day249_trace_eval.py
- [ ] [Day250 · 2027-08-20 周五 · Agent 工程化场景题](Day250/README.md) `课`｜代码 day250_incident.py
- [ ] [Day251 · 2027-08-21 周六 · 项目 M36：Agent 平台 v3 + 压测](Day251/README.md) `项目`｜代码 day251_m36_loadtest.py
- [ ] [Day252 · 2027-08-22 周日 · 复盘日：Agent 工程化面试串讲（闭卷 + 模拟面试）](Day252/README.md) `复盘`｜无代码

## P5 · YokeDev × 系统设计 × 包装（第 37–44 周）

### 第 37 周 · 系统设计（上）（Day253–Day259）

- [ ] [Day253 · 2027-08-23 周一 · 系统设计答题框架](Day253/README.md) `课`｜代码 day253_design_estimator.py
- [ ] [Day254 · 2027-08-24 周二 · 设计企业级 Agent 平台](Day254/README.md) `课`｜代码 day254_agent_platform.py
- [ ] [Day255 · 2027-08-25 周三 · 设计支持 1000 个并发任务的 Agent 系统](Day255/README.md) `课`｜代码 day255_capacity_sim.py
- [ ] [Day256 · 2027-08-26 周四 · 设计可暂停恢复的 Agent 系统](Day256/README.md) `课`｜代码 day256_pause_resume.py
- [ ] [Day257 · 2027-08-27 周五 · 设计多租户 RAG 知识库](Day257/README.md) `课`｜代码 day257_tenant_rag.py
- [ ] [Day258 · 2027-08-28 周六 · 项目 M37：YokeDev：需求分析与方案设计](Day258/README.md) `项目`｜代码 day258_m37_yokedev_design.py
- [ ] [Day259 · 2027-08-29 周日 · 复盘日：系统设计（上）（闭卷 + 模拟面试）](Day259/README.md) `复盘`｜无代码

### 第 38 周 · 系统设计（下）（Day260–Day266）

- [ ] [Day260 · 2027-08-30 周一 · 设计统一模型网关](Day260/README.md) `课`｜代码 day260_model_gateway.py
- [ ] [Day261 · 2027-08-31 周二 · 设计多 Agent 任务调度系统](Day261/README.md) `课`｜代码 day261_dag_scheduler.py
- [ ] [Day262 · 2027-09-01 周三 · 设计 AI Coding 平台](Day262/README.md) `课`｜代码 day262_consistent_hash.py
- [ ] [Day263 · 2027-09-02 周四 · 设计 AI 客服系统](Day263/README.md) `课`｜代码 day263_cs_router.py
- [ ] [Day264 · 2027-09-03 周五 · 容量估算与瓶颈分析](Day264/README.md) `课`｜代码 day264_bottleneck.py
- [ ] [Day265 · 2027-09-04 周六 · 项目 M38：YokeDev：编码与测试循环](Day265/README.md) `项目`｜代码 day265_m38_code_test_fix.py
- [ ] [Day266 · 2027-09-05 周日 · 复盘日：系统设计（下）（闭卷 + 模拟面试）](Day266/README.md) `复盘`｜无代码

### 第 39 周 · 后端深度补强（Day267–Day273）

- [ ] [Day267 · 2027-09-06 周一 · PostgreSQL：MVCC、隔离级别与锁](Day267/README.md) `课`｜代码 day267_mvcc.py
- [ ] [Day268 · 2027-09-07 周二 · Redis 持久化与集群](Day268/README.md) `课`｜代码 day268_redis_persist.py
- [ ] [Day269 · 2027-09-08 周三 · 消息队列：Kafka / RabbitMQ 与可靠投递](Day269/README.md) `课`｜代码 day269_mq_reliable.py
- [ ] [Day270 · 2027-09-09 周四 · 分布式：CAP、一致性与分布式事务](Day270/README.md) `课`｜代码 day270_saga.py
- [ ] [Day271 · 2027-09-10 周五 · 网络：TCP、HTTP/2 与 HTTPS](Day271/README.md) `课`｜代码 day271_tcp_state.py
- [ ] [Day272 · 2027-09-11 周六 · 项目 M39：YokeDev：Review 与发布](Day272/README.md) `项目`｜代码 day272_m39_review_gate.py
- [ ] [Day273 · 2027-09-12 周日 · 复盘日：后端深度补强（闭卷 + 模拟面试）](Day273/README.md) `复盘`｜无代码

### 第 40 周 · 简历与项目包装（Day274–Day280）

- [ ] [Day274 · 2027-09-13 周一 · JD 拆解：武汉目标公司的岗位要求](Day274/README.md) `课`｜代码 day274_jd_match.py
- [ ] [Day275 · 2027-09-14 周二 · 简历结构与关键词](Day275/README.md) `课`｜代码 day275_resume_lint.py
- [ ] [Day276 · 2027-09-15 周三 · 用 STAR 讲 YokeAgent](Day276/README.md) `课`｜代码 day276_star_check.py
- [ ] [Day277 · 2027-09-16 周四 · 用 STAR 讲 YokeDev](Day277/README.md) `课`｜代码 day277_yokedev_metrics.py
- [ ] [Day278 · 2027-09-17 周五 · 成果数据化与 GitHub 作品集](Day278/README.md) `课`｜代码 day278_portfolio.py
- [ ] [Day279 · 2027-09-18 周六 · 项目 M40：YokeDev 端到端演示 + 简历终版](Day279/README.md) `项目`｜代码 day279_m40_e2e.py
- [ ] [Day280 · 2027-09-19 周日 · 复盘日：简历与项目包装（闭卷 + 模拟面试）](Day280/README.md) `复盘`｜无代码

### 第 41 周 · 前端深度复盘（Day281–Day287）

- [ ] [Day281 · 2027-09-20 周一 · React 渲染机制与 Fiber](Day281/README.md) `课`｜代码 day281_fiber_scheduler.mjs
- [ ] [Day282 · 2027-09-21 周二 · Hooks 原理与闭包陷阱](Day282/README.md) `课`｜代码 day282_hooks.mjs
- [ ] [Day283 · 2027-09-22 周三 · AI 应用前端：流式、长列表与状态](Day283/README.md) `课`｜代码 day283_stream_list.mjs
- [ ] [Day284 · 2027-09-23 周四 · 性能优化与 Web Vitals](Day284/README.md) `课`｜代码 day284_web_vitals.mjs
- [ ] [Day285 · 2027-09-24 周五 · 前端工程化与 Monorepo](Day285/README.md) `课`｜代码 day285_monorepo.mjs
- [ ] [Day286 · 2027-09-25 周六 · 项目 M41：控制台体验打磨](Day286/README.md) `项目`｜代码 day286_m41_request_state.mjs
- [ ] [Day287 · 2027-09-26 周日 · 复盘日：前端深度复盘（闭卷 + 模拟面试）](Day287/README.md) `复盘`｜无代码

### 第 42 周 · Python 八股二轮（Day288–Day294）

- [ ] [Day288 · 2027-09-27 周一 · Python 基础与数据模型闭卷](Day288/README.md) `课`｜代码 day288_closed_book.py
- [ ] [Day289 · 2027-09-28 周二 · asyncio 与并发闭卷](Day289/README.md) `课`｜代码 day289_async_closed_book.py
- [ ] [Day290 · 2027-09-29 周三 · FastAPI 与 Web 闭卷](Day290/README.md) `课`｜代码 day290_fastapi_closed_book.py
- [ ] [Day291 · 2027-09-30 周四 · 数据库与缓存闭卷](Day291/README.md) `课`｜代码 day291_db_cache_closed_book.py
- [ ] [Day292 · 2027-10-01 周五 · 错题本清零](Day292/README.md) `课`｜代码 day292_mistake_book.py
- [ ] [Day293 · 2027-10-02 周六 · 项目 M42：文档、架构图与 ADR](Day293/README.md) `项目`｜代码 day293_m42_doc_check.py
- [ ] [Day294 · 2027-10-03 周日 · 复盘日：Python 八股二轮（闭卷 + 模拟面试）](Day294/README.md) `复盘`｜无代码

### 第 43 周 · AI 八股二轮（Day295–Day301）

- [ ] [Day295 · 2027-10-04 周一 · LLM 原理闭卷](Day295/README.md) `课`｜代码 day295_llm_closed_book.py
- [ ] [Day296 · 2027-10-05 周二 · RAG 闭卷](Day296/README.md) `课`｜代码 day296_rag_closed_book.py
- [ ] [Day297 · 2027-10-06 周三 · Agent 与 MCP 闭卷](Day297/README.md) `课`｜代码 day297_agent_closed_book.py
- [ ] [Day298 · 2027-10-07 周四 · Agent 工程化闭卷](Day298/README.md) `课`｜代码 day298_eng_closed_book.py
- [ ] [Day299 · 2027-10-08 周五 · 错题本清零](Day299/README.md) `课`｜代码 day299_mistakes_clear.py
- [ ] [Day300 · 2027-10-09 周六 · 项目 M43：技术文章](Day300/README.md) `项目`｜代码 day300_article_check.py
- [ ] [Day301 · 2027-10-10 周日 · 复盘日：AI 八股二轮（闭卷 + 模拟面试）](Day301/README.md) `复盘`｜无代码

### 第 44 周 · 模拟面试冲刺（Day302–Day308）

- [ ] [Day302 · 2027-10-11 周一 · 自我介绍与转型故事](Day302/README.md) `课`｜代码 day302_intro_check.py
- [ ] [Day303 · 2027-10-12 周二 · 项目深挖：YokeAgent 连环问](Day303/README.md) `课`｜代码 day303_followup_chain.py
- [ ] [Day304 · 2027-10-13 周三 · 项目深挖：YokeDev 连环问](Day304/README.md) `课`｜代码 day304_yokedev_guard.py
- [ ] [Day305 · 2027-10-14 周四 · 手写代码与算法](Day305/README.md) `课`｜代码 day305_handwrite.py
- [ ] [Day306 · 2027-10-15 周五 · 行为面与职业规划](Day306/README.md) `课`｜代码 day306_star_check.py
- [ ] [Day307 · 2027-10-16 周六 · 项目 M44：作品集终版](Day307/README.md) `项目`｜代码 day307_uptime_report.py
- [ ] [Day308 · 2027-10-17 周日 · 复盘日：模拟面试冲刺（闭卷 + 模拟面试）](Day308/README.md) `复盘`｜无代码

## P6 · 投递与面试（第 45–52 周）

### 第 45 周 · 投递与面试（一）（Day309–Day315）

- [ ] [Day309 · 2027-10-18 周一 · 投递节奏与渠道](Day309/README.md) `课`｜代码 day309_job_board.py
- [ ] [Day310 · 2027-10-19 周二 · 面试复盘（一）](Day310/README.md) `课`｜代码 day310_review_score.py
- [ ] [Day311 · 2027-10-20 周三 · 面试复盘（二）](Day311/README.md) `课`｜代码 day311_followup_chain.py
- [ ] [Day312 · 2027-10-21 周四 · 薄弱点补强（一）](Day312/README.md) `课`｜代码 day312_weak_rank.py
- [ ] [Day313 · 2027-10-22 周五 · 薄弱点补强（二）](Day313/README.md) `课`｜代码 day313_check_quiz.py
- [ ] [Day314 · 2027-10-23 周六 · 项目 M45：面试反馈修复（一）](Day314/README.md) `项目`｜代码 day314_trim_context.py
- [ ] [Day315 · 2027-10-24 周日 · 复盘日：投递与面试（一）（闭卷 + 模拟面试）](Day315/README.md) `复盘`｜无代码

### 第 46 周 · 场景题冲刺（Day316–Day322）

- [ ] [Day316 · 2027-10-25 周一 · 场景题：Agent 输出不稳定](Day316/README.md) `课`｜代码 day316_unstable.py
- [ ] [Day317 · 2027-10-26 周二 · 场景题：线上 Token 成本暴涨](Day317/README.md) `课`｜代码 day317_token_cost.py
- [ ] [Day318 · 2027-10-27 周三 · 场景题：RAG 答非所问](Day318/README.md) `课`｜代码 day318_rag_offtopic.py
- [ ] [Day319 · 2027-10-28 周四 · 场景题：任务执行到一半崩溃](Day319/README.md) `课`｜代码 day319_crash_resume.py
- [ ] [Day320 · 2027-10-29 周五 · 场景题：工具越权](Day320/README.md) `课`｜代码 day320_tool_overreach.py
- [ ] [Day321 · 2027-10-30 周六 · 项目 M46：场景题代码证明](Day321/README.md) `项目`｜代码 day321_scenarios.py
- [ ] [Day322 · 2027-10-31 周日 · 复盘日：场景题冲刺（闭卷 + 模拟面试）](Day322/README.md) `复盘`｜无代码

### 第 47 周 · 投递与面试（二）（Day323–Day329）

- [ ] [Day323 · 2027-11-01 周一 · 面试复盘（三）](Day323/README.md) `课`｜代码 day323_capacity.py
- [ ] [Day324 · 2027-11-02 周二 · 面试复盘（四）](Day324/README.md) `课`｜代码 day324_resume_idem.py
- [ ] [Day325 · 2027-11-03 周三 · 薄弱点补强（三）](Day325/README.md) `课`｜代码 day325_cancel.py
- [ ] [Day326 · 2027-11-04 周四 · 薄弱点补强（四）](Day326/README.md) `课`｜代码 day326_rag_metrics.py
- [ ] [Day327 · 2027-11-05 周五 · 高频题再过一遍](Day327/README.md) `课`｜代码 day327_drill.py
- [ ] [Day328 · 2027-11-06 周六 · 项目 M47：面试反馈修复（二）](Day328/README.md) `项目`｜无代码
- [ ] [Day329 · 2027-11-07 周日 · 复盘日：投递与面试（二）（闭卷 + 模拟面试）](Day329/README.md) `复盘`｜无代码

### 第 48 周 · 前沿跟进（Day330–Day336）

- [ ] [Day330 · 2027-11-08 周一 · 最新模型能力与选型更新](Day330/README.md) `课`｜代码 day330_upgrade_eval.py
- [ ] [Day331 · 2027-11-09 周二 · Agent 框架版本变化](Day331/README.md) `课`｜代码 day331_changelog_impact.py
- [ ] [Day332 · 2027-11-10 周三 · 多模态 Agent 与 Computer Use](Day332/README.md) `课`｜代码 day332_computer_use.py
- [ ] [Day333 · 2027-11-11 周四 · 推理模型与 Agent 规划](Day333/README.md) `课`｜代码 day333_plan_execute.py
- [ ] [Day334 · 2027-11-12 周五 · 给开源 Agent 项目提一个 PR](Day334/README.md) `课`｜代码 day334_pr_check.py
- [ ] [Day335 · 2027-11-13 周六 · 项目 M48：跟进新能力](Day335/README.md) `项目`｜代码 day335_gray_release.py
- [ ] [Day336 · 2027-11-14 周日 · 复盘日：前沿跟进（闭卷 + 模拟面试）](Day336/README.md) `复盘`｜无代码

### 第 49 周 · 投递与面试（三）（Day337–Day343）

- [ ] [Day337 · 2027-11-15 周一 · 面试复盘（五）](Day337/README.md) `课`｜代码 day337_agent_stop.py
- [ ] [Day338 · 2027-11-16 周二 · 面试复盘（六）](Day338/README.md) `课`｜代码 day338_roi.py
- [ ] [Day339 · 2027-11-17 周三 · 薄弱点补强（五）](Day339/README.md) `课`｜代码 day339_sse_resume.py
- [ ] [Day340 · 2027-11-18 周四 · 系统设计限时演练](Day340/README.md) `课`｜代码 day340_design_drill.py
- [ ] [Day341 · 2027-11-19 周五 · 项目讲述再打磨](Day341/README.md) `课`｜代码 day341_pitch_check.py
- [ ] [Day342 · 2027-11-20 周六 · 项目 M49：面试反馈修复（三）](Day342/README.md) `项目`｜代码 day342_m49_eval_sig.py
- [ ] [Day343 · 2027-11-21 周日 · 复盘日：投递与面试（三）（闭卷 + 模拟面试）](Day343/README.md) `复盘`｜无代码

### 第 50 周 · 面试与谈薪（Day344–Day350）

- [ ] [Day344 · 2027-11-22 周一 · 终面与总监面](Day344/README.md) `课`｜代码 day344_consistency.py
- [ ] [Day345 · 2027-11-23 周二 · 薪资结构：base、年终、股票与总包](Day345/README.md) `课`｜代码 day345_package.py
- [ ] [Day346 · 2027-11-24 周三 · 谈薪话术](Day346/README.md) `课`｜代码 day346_negotiate.py
- [ ] [Day347 · 2027-11-25 周四 · Offer 对比与选择](Day347/README.md) `课`｜代码 day347_offer_compare.py
- [ ] [Day348 · 2027-11-26 周五 · 入职前准备](Day348/README.md) `课`｜代码 day348_onboard_plan.py
- [ ] [Day349 · 2027-11-27 周六 · 项目 M50：项目讲述稿定稿](Day349/README.md) `项目`｜代码 day349_m50_followups.py
- [ ] [Day350 · 2027-11-28 周日 · 复盘日：面试与谈薪（闭卷 + 模拟面试）](Day350/README.md) `复盘`｜无代码

### 第 51 周 · 查漏补缺（Day351–Day357）

- [ ] [Day351 · 2027-11-29 周一 · 技术短板补强（一）](Day351/README.md) `课`｜代码 day351_radar.py
- [ ] [Day352 · 2027-11-30 周二 · 技术短板补强（二）](Day352/README.md) `课`｜代码 day352_resume.py
- [ ] [Day353 · 2027-12-01 周三 · 项目短板补强](Day353/README.md) `课`｜代码 day353_evidence.py
- [ ] [Day354 · 2027-12-02 周四 · 算法短板补强](Day354/README.md) `课`｜代码 day354_templates.py
- [ ] [Day355 · 2027-12-03 周五 · 表达短板补强](Day355/README.md) `课`｜代码 day355_answer_check.py
- [ ] [Day356 · 2027-12-04 周六 · 项目 M51：补短板](Day356/README.md) `项目`｜代码 day356_m51_board.py
- [ ] [Day357 · 2027-12-05 周日 · 复盘日：查漏补缺（闭卷 + 模拟面试）](Day357/README.md) `复盘`｜代码 day357_retention.py

### 第 52 周 · 下一年路线（Day358–Day364）

- [ ] [Day358 · 2027-12-06 周一 · 技术选型与决策文档](Day358/README.md) `课`｜代码 day358_adr_lint.py
- [ ] [Day359 · 2027-12-07 周二 · 技术影响力与带人](Day359/README.md) `课`｜代码 day359_mentor.py
- [ ] [Day360 · 2027-12-08 周三 · 年度技术栈回顾](Day360/README.md) `课`｜代码 day360_tech_radar.py
- [ ] [Day361 · 2027-12-09 周四 · 下一年路线：资深 Agent 工程师 / 架构](Day361/README.md) `课`｜代码 day361_roadmap.py
- [ ] [Day362 · 2027-12-10 周五 · YokeAgent 最终演示](Day362/README.md) `课`｜代码 day362_demo_plan.py
- [ ] [Day363 · 2027-12-11 周六 · 项目 M52：年度演示与开源](Day363/README.md) `项目`｜代码 day363_oss_check.py
- [ ] [Day364 · 2027-12-12 周日 · 复盘日：下一年路线（闭卷 + 模拟面试）](Day364/README.md) `复盘`｜无代码

### 第 53 周 · 年度总结

- [ ] [Day365 · 2027-12-13 周一 · 年度总结与下一年计划](Day365/README.md) `复盘`｜代码 day365_year_summary.py

---

生成命令：`node scripts/build-study-days.js`。内容来自 `web/data/`，不要直接改这里的讲解；课程更新后重新生成即可。
