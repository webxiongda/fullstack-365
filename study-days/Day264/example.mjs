// 把 App 原生能力包装成 Agent 端侧工具：schema + 权限 + 超时 + 降级
const bridge = {
  async call(method, params, timeoutMs = 50) {
    const table = {
      getLocation: () => ({ lat: 31.23, lng: 121.47 }),
      scanCode: () => ({ code: "ORDER-1024" }),
      pay: () => ({ ok: true, tradeNo: "T20261217" }),
      speak: (p) => ({ text: p.text }),
    };
    if (!table[method]) throw new Error("UNKNOWN_METHOD");
    return Promise.race([
      Promise.resolve(table[method](params)),
      new Promise((_, reject) => setTimeout(() => reject(new Error("TIMEOUT")), timeoutMs)),
    ]);
  },
};

const tools = [
  { name: "getLocation", level: "read", schema: { type: "object", properties: {} } },
  { name: "scanCode", level: "read", schema: { type: "object", properties: {} } },
  { name: "pay", level: "dangerous", schema: { type: "object", properties: { amount: { type: "number" } } } },
];

async function invoke(tool, params, userApproved) {
  if (tool.level === "dangerous" && !userApproved) return { status: "WAITING_HUMAN", tool: tool.name };
  try {
    return { status: "OK", tool: tool.name, data: await bridge.call(tool.name, params) };
  } catch (e) {
    return { status: "FALLBACK", tool: tool.name, reason: e.message };
  }
}

(async () => {
  console.log(tools.map(t => t.name + ":" + t.level).join(", "));
  console.log(JSON.stringify(await invoke(tools[0], {})));
  console.log(JSON.stringify(await invoke(tools[2], { amount: 129 }, false)));
  console.log(JSON.stringify(await invoke(tools[2], { amount: 129 }, true)));
  console.log(JSON.stringify(await invoke({ name: "speak", level: "read" }, { text: "好的" })));
})();
