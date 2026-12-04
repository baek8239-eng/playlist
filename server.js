// 테마곡 플레이리스트 - 로컬 서버
// 실행: node server.js  →  브라우저에서 http://localhost:5173
const http = require("http");
const fs = require("fs");
const path = require("path");

const PORT = 5173;
const ROOT = __dirname;
const TYPES = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8", ".json": "application/json",
  ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png",
  ".gif": "image/gif", ".webp": "image/webp", ".svg": "image/svg+xml",
  ".mp3": "audio/mpeg", ".m4a": "audio/mp4", ".wav": "audio/wav",
  ".ogg": "audio/ogg", ".flac": "audio/flac",
};

const URL_ = `http://localhost:${PORT}`;
function openBrowser() {
  const { exec } = require("child_process");
  const cmd = process.platform === "win32" ? `start "" "${URL_}"`
    : process.platform === "darwin" ? `open "${URL_}"` : `xdg-open "${URL_}"`;
  exec(cmd);
}

const server = http.createServer((req, res) => {
  let urlPath;
  try { urlPath = decodeURIComponent(new URL(req.url, "http://x").pathname); }
  catch { res.writeHead(400); return res.end(); }
  if (urlPath === "/") urlPath = "/index.html";

  const file = path.join(ROOT, urlPath);
  if (!file.startsWith(ROOT + path.sep)) { res.writeHead(403); return res.end(); }

  fs.stat(file, (err, st) => {
    if (err || !st.isFile()) { res.writeHead(404); return res.end("Not found"); }
    const type = TYPES[path.extname(file).toLowerCase()] || "application/octet-stream";
    const headers = { "Content-Type": type, "Accept-Ranges": "bytes", "Cache-Control": "no-cache" };

    // 음악 재생바 이동(구간 요청) 지원
    const range = req.headers.range && /bytes=(\d*)-(\d*)/.exec(req.headers.range);
    if (range) {
      let start = range[1] ? +range[1] : st.size - +range[2];
      let end = range[1] && range[2] ? +range[2] : st.size - 1;
      if (start >= st.size || start > end) {
        res.writeHead(416, { "Content-Range": `bytes */${st.size}` }); return res.end();
      }
      end = Math.min(end, st.size - 1);
      res.writeHead(206, { ...headers, "Content-Range": `bytes ${start}-${end}/${st.size}`, "Content-Length": end - start + 1 });
      return fs.createReadStream(file, { start, end }).pipe(res);
    }
    res.writeHead(200, { ...headers, "Content-Length": st.size });
    fs.createReadStream(file).pipe(res);
  });
});

// 이미 서버가 켜져 있으면 새로 켜지 않고 브라우저만 연다
server.on("error", err => {
  if (err.code !== "EADDRINUSE") throw err;
  console.log(`DEAR, MUSIC 이 이미 실행 중이에요. 브라우저를 엽니다: ${URL_}`);
  openBrowser();
  setTimeout(() => process.exit(0), 1500);
});

// 서버가 준비된 다음에 브라우저를 연다
server.listen(PORT, () => {
  console.log(`DEAR, MUSIC 실행 중: ${URL_}`);
  console.log("이 창을 닫으면 사이트가 꺼져요.");
  if (!process.argv.includes("--no-open")) openBrowser();
});
