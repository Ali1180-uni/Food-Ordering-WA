const { createServer } = require("node:http");
const next = require("next");
const compress = require("compression")({
  threshold: 256,
  brotli: { enabled: true },
});
const port = Number(process.env.PORT || 3000);
process.env.CRAVE_SOCKET_PEER = "1";
const app = next({ dev: false, port });
const handle = app.getRequestHandler();
app.prepare().then(() =>
  createServer((req, res) => {
    req.headers["x-crave-peer"] = req.socket.remoteAddress || "unknown";
    compress(req, res, () => handle(req, res));
  }).listen(port, process.env.BIND_HOST || "127.0.0.1", () =>
    console.log("Storefront listening on port", port),
  ),
);
