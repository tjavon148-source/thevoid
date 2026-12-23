// Look at the built site on this PC: node tools/serve.mjs, then open http://127.0.0.1:8131
import http from 'node:http';import fs from 'node:fs';import path from 'node:path';
const root=path.join(import.meta.dirname,'..','site'),T={html:'text/html; charset=utf-8',css:'text/css',js:'text/javascript',svg:'image/svg+xml',png:'image/png',woff2:'font/woff2',xml:'application/xml',txt:'text/plain'};
http.createServer((q,r)=>{let p=decodeURIComponent(new URL(q.url,'http://x').pathname);if(p.endsWith('/'))p+='index.html';let f=path.join(root,p),code=200;if(!f.startsWith(root)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){f=path.join(root,'404.html');code=404}
 r.writeHead(code,{'content-type':T[f.split('.').pop()]||'application/octet-stream','cache-control':'no-store'});fs.createReadStream(f).pipe(r)}).listen(8131,'127.0.0.1',511,()=>console.log('Open http://127.0.0.1:8131'));
