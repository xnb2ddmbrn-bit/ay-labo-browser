// Run from repository root with Node 22+. Simulated file permissions, no network or disk writes.
const fs=require('node:fs'),assert=require('node:assert/strict')
const src=fs.readFileSync('build.mjs','utf8')
const block=src.slice(src.indexOf('const fmt=t=>'),src.indexOf("$('#shieldOpen').onclick"))
const js=Function('return `'+block+'`')()
const s=js
const pack=Function('articles',s.slice(s.indexOf('function cleanNOVA'),s.indexOf('async function syncFile'))+'return packet()')
const a={url:'https://example.org/story?utm_source=demo',title:'テスト 予測',source:'テスト',category:'国内',opened:'2026-12-01T00:00:00.000Z',id:'NB-11111111-1111-4111-8111-111111111111',note:'PRIVATE_NOTE'}
const rows=[a,{...a,url:'https://example.org/b',title:'物価10円',id:a.id.replace('1111','2222'),note:''}]
const receipt={schema:'AY-NOVA-receipt/1',checked:new Date().toISOString(),accepted:2,count:2,total:2,new:2,rejected:0,unmatched:0,practice:0}
const nodes={},$=id=>nodes[id]??={click(){this.onclick?.()},setAttribute(){},showModal(){this.open=true}}
const body=pack(rows),h=require('crypto').createHash('sha256').update(body).digest('hex')
const key='ay-nova.articles.v1',m=new Map([[key,JSON.stringify(rows)],[key+'.enabled','1'],[key+'.link.articles.hash',h]])
let allowed=false,asks=0,writes=0
const files={}
for(let k of ['articles','receipt']){
 m.set(key+'.link.'+k,k)
 files[k]={token:k,file:{name:k+'.json',async getFile(){return new File([k==='articles'?body:JSON.stringify({...receipt,heartbeat:new Date().toISOString(),sha256:h})],k)},async queryPermission(){return allowed?'granted':'prompt'},async requestPermission(){asks++;allowed=true;return 'granted'},async createWritable(){writes++;throw Error()}}}
}
const win={showOpenFilePicker(){},setInterval(){},addEventListener(){}}
const api=Function('$','document','localStorage','window','navigator','files',js.replace('const saved=await accessLink(k)','const saved=await Promise.resolve(files[k])')+';return {monitorLinks,restoreLink,novaLinks,forgetLink}')($,{}, {getItem:k=>m.get(k),removeItem:k=>m.delete(k)},win,{},files)
const wait=()=>new Promise(done=>setImmediate(done)),check=r=>{console.log($('#novaLink').textContent);assert.match($('#novaLink').textContent,r)}
;(async()=>{
 await wait();check(/記事を再許可/);await api.monitorLinks();assert.equal(asks,0)
 await $('#novaLink').onclick();await wait();check(/受信照合済み/);assert.equal(asks,1)
 allowed=false;await api.monitorLinks();check(/記事を再許可/)
 allowed=true;await api.monitorLinks();check(/受信照合済み/);assert.equal(asks,1)
 allowed=false;await api.monitorLinks();m.set(key+'.link.articles.hash','bad');allowed=true;await api.monitorLinks();check(/上書き保留/);assert.equal(writes,0)
 await api.forgetLink('articles');await api.monitorLinks();assert(!api.novaLinks.articles.file);console.log('PASS')
})()
