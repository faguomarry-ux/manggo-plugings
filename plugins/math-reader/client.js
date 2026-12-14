function settings({ config, manggo }, messages, stream) {
  let url;
  try { url = new URL(config.endpoint); } catch {}
  if (!url || url.username || url.password || !(url.protocol === "https:" ||
      (url.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)))) {
    throw new manggo.ServiceError("validation", "请填写完整的 HTTPS 接口地址，本机服务可使用 HTTP。");
  }
  if (!config.model?.trim()) throw new manggo.ServiceError("validation", "请填写模型名称。");
  const key = config.apiKey?.trim();
  const format = config.apiFormat || "chat";
  const model = config.model.trim();
  const deepseek = url.hostname === "api.deepseek.com";
  if (deepseek && format === "chat" && /^\/(v1\/?)?$/.test(url.pathname))
    url.pathname = "/chat/completions";
  if (deepseek && model.toLowerCase() === "deepseek-v4-pro" && messages.some(m => Array.isArray(m.content)))
    throw new manggo.ServiceError("validation", "DeepSeek V4 Pro 不支持图片，请用 deepseek-flash 做截图识别。");
  if (!key && (deepseek || ["api.openai.com","api.anthropic.com","generativelanguage.googleapis.com"].includes(url.hostname))) throw new manggo.ServiceError("secretKey", "请填写 API Key。");
  const headers = { "Content-Type": "application/json" };
  if (format === "anthropic") {
    headers["anthropic-version"] = "2023-06-01";
    if (key) headers["x-api-key"] = key;
  } else if (key) headers.Authorization = "Bearer " + key;
  const body = buildBody(format, model, messages, stream, manggo);
  if (deepseek && format === "chat") body.thinking = {type:"disabled"};
  return { url: url.href, headers, format, body };
}

// All three services send one user message, optionally preceded by a system instruction.
function buildBody(format, model, messages, stream, manggo) {
  if (format === "chat") return {model, messages, stream};
  const system = messages.find(m => m.role === "system")?.content;
  const user = messages.find(m => m.role === "user");
  const parts = typeof user.content === "string" ? [{type:"text", text:user.content}] : user.content;
  const imageData = part => part.image_url.url.slice("data:image/png;base64,".length);
  if (format === "responses") {
    const content = parts.map(p => p.type === "text" ? {type:"input_text",text:p.text}
      : {type:"input_image",image_url:p.image_url.url});
    return {model, instructions:system, input:[{role:"user",content}], store:false, stream:false};
  }
  if (format === "anthropic") {
    const content = parts.map(p => p.type === "text" ? p :
      {type:"image", source:{type:"base64",media_type:"image/png",data:imageData(p)}});
    return {model, system, messages:[{role:"user",content}], max_tokens:4096, stream:false};
  }
  if (format === "ollama") {
    const images = parts.filter(p => p.type === "image_url").map(imageData);
    const content = parts.filter(p => p.type === "text").map(p => p.text).join("\n");
    return {model, messages:images.length ? [...messages.filter(m => m.role === "system"),
      {role:"user",content,images}] : messages, stream:false};
  }
  throw new manggo.ServiceError("validation", "请选择支持的 API 格式。");
}

function readResult(result, format, manggo) {
  const fail = () => { throw new manggo.ServiceError("api", "模型未返回完整文本，请检查 API 格式、模型或缩短选区。"); };
  if (!result || result.error) fail();
  if (format === "responses") {
    if (result.status !== "completed") fail();
    return result.output.filter(item => item.type === "message").flatMap(item => item.content)
      .filter(p => p.type === "output_text").map(p => p.text).join("");
  }
  if (format === "anthropic") {
    if (!["end_turn","stop_sequence"].includes(result.stop_reason)) fail();
    return result.content.filter(p => p.type === "text").map(p => p.text).join("");
  }
  if (format === "ollama") {
    if (!result.done || (result.done_reason && result.done_reason !== "stop")) fail();
    return result.message?.content;
  }
  const choice = result.choices?.[0];
  checkFinish(choice, manggo);
  return choice?.message?.content;
}

function checkFinish(choice, manggo) {
  if (choice?.finish_reason && choice.finish_reason !== "stop") {
    const hint = choice.finish_reason === "length" ? "译文超过模型长度限制，请缩短选区。" : "模型未能完整返回译文，请检查输入与模型设置。";
    throw new manggo.ServiceError("api", hint);
  }
}

async function readStream(response, emit, manggo) {
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let pending = "";
  let finished = false;
  try {
    while (true) {
      const { value, done } = await reader.read();
      pending += decoder.decode(value, { stream: !done });
      const lines = pending.split(/\r?\n/);
      pending = done ? "" : lines.pop();
      for (const line of lines) {
        if (!line.startsWith("data:")) continue;
        const data = line.slice(5).trim();
        if (data === "[DONE]") return;
        if (!data) continue;
        const chunk = JSON.parse(data);
        if (chunk.error) throw new manggo.ServiceError("api", "模型返回错误，请检查配置或额度。");
        const choice = chunk.choices?.[0];
        checkFinish(choice, manggo);
        if (choice?.delta?.content) emit(choice.delta.content);
        if (choice?.finish_reason) finished = true;
      }
      if (done) break;
    }
    if (!finished) throw new manggo.ServiceError("api", "流式响应中断，请重试或关闭流式显示。");
  } finally {
    reader.releaseLock();
  }
}

export async function complete(messages, stream, emit, options) {
  const { utils, manggo, signal } = options;
  const { url, headers, format, body } = settings(options, messages, stream);
  let response;
  try {
    response = await utils.fetch(url, {
      method: "POST", headers, signal, redirect: "error",
      body: JSON.stringify(body)
    });
  } catch (error) {
    if (signal?.aborted) throw error;
    throw new manggo.ServiceError("network", "无法连接模型，请检查地址和网络。");
  }
  if (!response.ok) {
    const auth = [401, 403].includes(response.status);
    const hint = auth ? "请检查密钥和模型权限" : response.status === 429 ? "请求过多或额度不足" : "请检查接口、模型和流式设置";
    throw new manggo.ServiceError(auth ? "secretKey" : "api", `${hint}（HTTP ${response.status}）。`);
  }
  try {
    if (body.stream && response.headers.get("content-type")?.toLowerCase().includes("text/event-stream")) {
      await readStream(response, emit, manggo);
    } else {
      const value = readResult(await response.json(), format, manggo);
      if (typeof value !== "string" || !value.trim())
        throw new manggo.ServiceError("api", "模型没有返回文本，请检查模型及 API 格式。");
      emit(value);
    }
  } catch (error) {
    if (signal?.aborted || error.type) throw error;
    throw new manggo.ServiceError("api", "无法解析响应，请检查 API 格式和地址或关闭流式显示。");
  }
}

export async function request(messages, options) {
  let result;
  await complete(messages, false, text => { result = text; }, options);
  return result.trim();
}
