// Look at the built site on this PC: node tools/serve.mjs, then open http://127.0.0.1:8131
// Like the live host, it always sends whole files (no byte ranges), so video behaves here as it will there.
import http from 'node:http';import fs from 'node:fs';import path from 'node:path';
const root=path.join(import.meta.dirname,'..','site'),T={html:'text/html; charset=utf-8',css:'text/css',js:'text/javascript',svg:'image/svg+xml',png:'image/png',webp:'image/webp',woff2:'font/woff2',xml:'application/xml',txt:'text/plain',mp4:'video/mp4',m3u8:'application/vnd.apple.mpegurl',ts:'video/mp2t'};
http.createServer((q,r)=>{let p=decodeURIComponent(new URL(q.url,'http://x').pathname);if(p.endsWith('/'))p+='index.html';let f=path.join(root,p),code=200;if(!f.startsWith(root)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){f=path.join(root,'404.html');code=404}
 r.writeHead(code,{'content-type':T[f.split('.').pop()]||'application/octet-stream','content-length':fs.statSync(f).size,'cache-control':'no-store'});fs.createReadStream(f).pipe(r)}).listen(8131,'127.0.0.1',511,()=>console.log('Open http://127.0.0.1:8131'));
