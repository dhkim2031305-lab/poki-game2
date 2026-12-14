// 사용: node shot.js 파일.glb 출력.png
const {chromium}=require('playwright');(async()=>{const [f,out]=process.argv.slice(2);const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']});const p=await b.newPage({viewport:{width:1280,height:720}});
const http=require('http'),fs=require('fs'),path=require('path');const srv=http.createServer((q,r)=>{const fp=path.join(process.cwd(),decodeURIComponent(q.url.split('?')[0]));fs.readFile(fp,(e,d)=>{if(e){r.writeHead(404);r.end();return}r.writeHead(200,{'Content-Type':fp.endsWith('.html')?'text/html':'application/octet-stream'});r.end(d)})}).listen(8765);
const shots=[];for(const qs of ['pitch=48&dist=30','pitch=28&dist=27&yaw=35']){await p.goto('http://localhost:8765/view.html?f='+f+'&'+qs);await p.waitForFunction(()=>document.title==='done',{timeout:180000});shots.push(await p.screenshot());}
fs.writeFileSync(out+'.a.png',shots[0]);fs.writeFileSync(out+'.b.png',shots[1]);await b.close();srv.close();})();
