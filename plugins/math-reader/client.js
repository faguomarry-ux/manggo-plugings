function settings({ config, manggo }) {
  let url;
  try { url = new URL(config.endpoint); } catch {}
  if (!url || url.username || url.password || !(url.protocol === "https:" ||
      (url.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)))) {
    throw new manggo.ServiceError("validation", "请填写完整的 HTTPS 接口地址，本机服务可使用 HTTP。");
  }
  if (!config.model?.trim()) throw new manggo.ServiceError("validation", "请填写模型名称。");
  const key = config.apiKey?.trim();
  if (!key && url.hostname === "api.openai.com") throw new manggo.ServiceError("secretKey", "请填写 API Key。");
  const headers = { "Content-Type": "application/json" };
  if (key) headers.Authorization = "Bearer " + key;
  return { url: url.href, headers };
}

export async function request(messages, options) {
  const { config, manggo, utils, signal } = options;
  const { url, headers } = settings(options);
  let response;
  try {
    response = await utils.fetch(url, {
      method: "POST", headers, signal, redirect: "error",
      body: JSON.stringify({ model: config.model.trim(), messages, stream: false })
    });
  } catch (error) {
    if (signal.aborted) throw error;
    throw new manggo.ServiceError("network", "无法连接模型，请检查接口与网络。");
  }
  if (!response.ok) {
    const auth = [401, 403].includes(response.status);
    throw new manggo.ServiceError(auth ? "secretKey" : "api",
      (auth ? "请检查密钥和模型权限" : "请检查接口、模型及额度") + "（HTTP " + response.status + "）。");
  }
  let data;
  try { data = await response.json(); } catch (error) {
    if (signal.aborted) throw error;
  }
  const choice = data?.choices?.[0];
  const value = choice?.message?.content;
  if (typeof value !== "string" || !value.trim() || (choice.finish_reason && choice.finish_reason !== "stop"))
    throw new manggo.ServiceError("api", "模型结果为空或不完整，请检查接口或缩小选区。");
  return value.trim();
}
