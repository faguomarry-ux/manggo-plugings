import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as smart from "../plugins/smart-translate/main.js";
import * as math from "../plugins/math-reader/main.js";

class ServiceError extends Error {
  constructor(type, message) { super(message); this.type = type; }
}

const formats = {
  chat: ["https://api.deepseek.com/chat/completions", text => ({
    choices:[{finish_reason:"stop", message:{content:text, reasoning_content:"hidden"}}]
  })],
  responses: ["https://api.openai.com/v1/responses", text => ({
    status:"completed", output:[{type:"reasoning"}, {type:"message", content:[{type:"output_text",text}]}]
  })],
  anthropic: ["https://api.anthropic.com/v1/messages", text => ({
    stop_reason:"end_turn", content:[{type:"thinking",thinking:"hidden"}, {type:"text",text}]
  })],
  ollama: ["http://127.0.0.1:11434/api/chat", content => ({
    done:true, done_reason:"stop", message:{content}
  })]
};
const image = readFileSync("plugins/math-reader/probe.png").toString("base64");
function setup(apiFormat, result) {
  const calls = [];
  const [endpoint, reply] = formats[apiFormat];
  return {
    calls, config:{apiFormat,endpoint,apiKey:apiFormat === "ollama" ? "" : "test-only",
      model:apiFormat === "chat" ? "deepseek-flash" : "example", stream:true, mode:"plain",
      tone:"natural", latexStyle:"raw", ocrMode:"single", reflow:true},
    manggo:{ServiceError}, glossary:{getTerms:()=>[]}, setResult(){},
    signal:new AbortController().signal,
    utils:{readTextFile:name=>readFileSync("plugins/math-reader/"+name,"utf8"),
      fetch:async (url,init)=>{
        calls.push({url,...init,body:JSON.parse(init.body)});
        return Response.json(reply(result));
      }}
  };
}

for (const [format,[endpoint]] of Object.entries(formats)) {
  test(format+" 翻译、测试连接、论文公式回填与图片载荷", async () => {
    const o = setup(format,"译文");
    assert.equal((await smart.translate("Hello","en","zh",o)).text,"译文");
    assert(await smart.validate(o));
    const paper = setup(format,"设 [[M0]] 为流形。");
    assert.equal((await math.translate("Let $M$ be a manifold.","en","zh",paper)).text,"设 $M$ 为流形。");
    assert(!JSON.stringify(paper.calls[0].body).includes("$M$"));
    const vision = setup(format,"x^2");
    assert.equal(await math.recognizeVision(image,"auto",vision),"x^2");
    for (const call of [...o.calls,...paper.calls,...vision.calls]) {
      assert.equal(call.url,endpoint);
      assert.equal(call.redirect,"error");
      assert(!JSON.stringify(call.body).includes("test-only"));
      assert.equal(call.headers.Authorization,["chat","responses"].includes(format)?"Bearer test-only":undefined);
      assert.equal(call.headers["x-api-key"],format==="anthropic"?"test-only":undefined);
    }
    assert.equal(o.calls[0].body.stream,format==="chat");
    const {body,headers} = vision.calls[0];
    assert.equal(body.stream,false);
    if (format === "chat") {
      assert.equal(body.thinking.type,"disabled");
      assert.equal(body.messages[1].content[1].image_url.url,"data:image/png;base64,"+image);
    } else if (format === "responses") {
      assert.equal(body.store,false);
      assert(body.instructions);
      assert.deepEqual(body.input[0].content[1],{type:"input_image",image_url:"data:image/png;base64,"+image});
    } else if (format === "anthropic") {
      assert.equal(headers["anthropic-version"],"2023-06-01");
      assert(body.system && body.max_tokens);
      assert.deepEqual(body.messages[0].content[1].source,{type:"base64",media_type:"image/png",data:image});
    } else assert.deepEqual(body.messages[1].images,[image]);
  });
}

test("DeepSeek 补全根地址、拒绝缺失密钥和不支持图片的模型", async () => {
  for (const path of ["","/v1","/v1/"]) {
    const o = setup("chat","OK");
    o.config.endpoint = "https://api.deepseek.com"+path;
    await smart.validate(o);
    assert.equal(o.calls[0].url,formats.chat[0]);
  }
  const o = setup("chat","OK");
  o.config.model = "deepseek-v4-pro";
  await assert.rejects(math.recognizeVision(image,"auto",o),{type:"validation"});
  o.config.apiKey = "";
  await assert.rejects(smart.validate(o),{type:"secretKey"});
  assert.equal(o.calls.length,0);
});

test("不同格式均拒绝未完整返回的结果", async () => {
  for (const [name,data] of Object.entries({
    responses:{status:"incomplete",output:[{type:"message",content:[{type:"output_text",text:"partial"}]}]},
    anthropic:{stop_reason:"max_tokens",content:[{type:"text",text:"partial"}]},
    ollama:{done:false,message:{content:"partial"}}
  })) {
    const o = setup(name,"");
    o.utils.fetch = async () => Response.json(data);
    await assert.rejects(smart.validate(o),{type:"api"});
  }
});

test("三个配置入口格式一致，旧配置保持 Chat Completions", async () => {
  for (const [name,id] of [["math-reader","paper"],["math-reader","paper-ocr"],["smart-translate","translate"]]) {
    const m = JSON.parse(readFileSync("plugins/"+name+"/manggo.plugin.json"));
    const f = m.services.find(s=>s.id===id).config.find(c=>c.key==="apiFormat");
    assert.equal(f.default,"chat");
    assert.deepEqual(f.options.map(opt=>opt.value),Object.keys(formats));
  }
  const o = setup("chat","OK");
  delete o.config.apiFormat;
  o.config.endpoint = "https://example.org/gateway";
  assert(await smart.validate(o));
  assert.equal(o.calls[0].body.thinking,undefined);
  assert.equal(o.calls[0].url,o.config.endpoint);
});

test("拒绝不安全或未知的配置，不向备用站点转发密钥", async () => {
  for (const endpoint of ["http://api.deepseek.com/chat/completions","https://name:pass@example.org/api"]) {
    const o = setup("chat","OK");
    o.config.endpoint = endpoint;
    await assert.rejects(smart.validate(o),{type:"validation"});
    assert.equal(o.calls.length,0);
  }
  const o = setup("chat","OK");
  o.config.apiFormat = "unknown";
  await assert.rejects(smart.validate(o),{type:"validation"});
  assert.equal(o.calls.length,0);
});
