// Stand-in for the Claude Messages API used by the E2E suite, so tests never spend real credits.
// Streams a short answer in the same server-sent-event format as the real API and records the
// last request so tests can check what the app sent (model, resume, caching).
import http from "node:http";

const PORT = Number(process.env.MOCK_ANTHROPIC_PORT || 3199);
let lastRequest = null;

const sse = (res, event, data) => res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);

http
  .createServer((req, res) => {
    if (req.method === "GET" && req.url === "/__last") {
      res.writeHead(200, { "Content-Type": "application/json" });
      return res.end(JSON.stringify(lastRequest));
    }
    if (req.method === "GET" && req.url === "/__health") return res.end("ok");
    if (req.method !== "POST" || !req.url.startsWith("/v1/messages")) {
      res.writeHead(404);
      return res.end();
    }

    let body = "";
    req.on("data", (c) => (body += c));
    req.on("end", () => {
      const parsed = JSON.parse(body || "{}");
      const userText = (parsed.messages?.[0]?.content ?? [])
        .filter((b) => b.type === "text")
        .map((b) => b.text)
        .join(" ");
      if (userText.includes("The other person just said")) lastRequest = { url: req.url, headers: req.headers, body: parsed };

      // Structured (non-streaming) requests come from mock interviews.
      const fields = parsed.output_config?.format?.schema?.properties;
      if (fields) {
        const n = /Ask question (\d+)/.exec(userText)?.[1];
        const values = { question: `Practice question ${n}?`, score: 70, feedback: "Clear start. Add a result.", better_answer: "Mock stronger answer.", summary: "Mock summary: practise giving results." };
        const text = JSON.stringify(Object.fromEntries(Object.keys(fields).map((k) => [k, values[k]])));
        res.writeHead(200, { "Content-Type": "application/json" });
        return res.end(
          JSON.stringify({ id: "msg_mock", type: "message", role: "assistant", model: parsed.model, content: [{ type: "text", text }], stop_reason: "end_turn", stop_sequence: null, usage: { input_tokens: 10, output_tokens: 10 } }),
        );
      }

      const said = /"""([\s\S]*?)"""/.exec(userText)?.[1] ?? "your screen";
      const words = `In my last role I led this kind of work. Mock answer to: ${said.slice(0, 80)}`.split(" ");

      res.writeHead(200, { "Content-Type": "text/event-stream", "Cache-Control": "no-cache", Connection: "keep-alive" });
      sse(res, "message_start", {
        type: "message_start",
        message: { id: "msg_mock", type: "message", role: "assistant", model: parsed.model, content: [], stop_reason: null, stop_sequence: null, usage: { input_tokens: 10, output_tokens: 1 } },
      });
      sse(res, "content_block_start", { type: "content_block_start", index: 0, content_block: { type: "text", text: "" } });
      let i = 0;
      const timer = setInterval(() => {
        if (i < words.length) {
          sse(res, "content_block_delta", { type: "content_block_delta", index: 0, delta: { type: "text_delta", text: (i ? " " : "") + words[i++] } });
          return;
        }
        clearInterval(timer);
        sse(res, "content_block_stop", { type: "content_block_stop", index: 0 });
        sse(res, "message_delta", { type: "message_delta", delta: { stop_reason: "end_turn", stop_sequence: null }, usage: { output_tokens: words.length } });
        sse(res, "message_stop", { type: "message_stop" });
        res.end();
      }, 15);
    });
  })
  .listen(PORT, () => console.log(`mock anthropic on ${PORT}`));
