// Relay ndogo: Cloudflare -> (Render hapa) -> Deriv. Inapitisha ujumbe pande zote bila kuubadilisha.
const http = require("http");
const { WebSocketServer, WebSocket } = require("ws");

const KEY = process.env.RELAY_KEY;
if (!KEY) throw new Error("Weka RELAY_KEY kwenye Environment ya Render");
const UPSTREAM = "wss://api.derivws.com/trading/v1/options/ws/public";

const server = http.createServer((req, res) => {
  res.writeHead(200);
  res.end("ok");
});
const wss = new WebSocketServer({ noServer: true });

server.on("upgrade", (req, socket, head) => {
  const url = new URL(req.url, "http://relay");
  if (url.pathname !== `/k/${KEY}`) {
    socket.end("HTTP/1.1 401 Unauthorized\r\n\r\n");
    return;
  }
  wss.handleUpgrade(req, socket, head, (client) => relay(client, url.search));
});

function relay(client, query) {
  const upstream = new WebSocket(UPSTREAM + query);
  const queue = []; // ujumbe unaofika kabla Deriv haijafunguka
  client.on("message", (data) => {
    if (upstream.readyState === WebSocket.OPEN) upstream.send(data.toString());
    else queue.push(data.toString());
  });
  upstream.on("open", () => queue.splice(0).forEach((m) => upstream.send(m)));
  upstream.on("message", (data) => {
    if (client.readyState === WebSocket.OPEN) client.send(data.toString());
  });
  upstream.on("error", (err) => {
    console.error("Deriv:", err.message);
    if (client.readyState === WebSocket.OPEN) client.close(1011, err.message.slice(0, 100));
  });
  upstream.on("close", () => client.close());
  client.on("close", () => upstream.close());
  client.on("error", () => upstream.terminate());
}

server.listen(process.env.PORT || 10000, () => console.log("relay iko tayari"));
