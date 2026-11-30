/* Run synthetic cross-account security cases without a deployment or paid providers. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');
const root = path.resolve(__dirname, '..');
const oldJs = require.extensions['.js'];
function compile(module, file) {
  module._compile(ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true } }).outputText, file);
}
require.extensions['.ts'] = compile;
require.extensions['.js'] = (module,file) => file.startsWith(path.join(root,'convex','_generated')) ? compile(module,file) : oldJs(module,file);
const { assertOwned } = require('../convex/access.ts');
const documents = require('../convex/documents.ts');
const riders = require('../convex/riders.ts');
const pending = require('../convex/pendingActions.ts');
const docHttp = require('../convex/documentHttp.ts');
const { getFunctionName } = require('convex/server');
const { readLimited, documentContentType } = require('../lib/filePolicy.ts');
const { tokenUsage, estimateTokenUsd } = require('../lib/aiCosts.ts');
const { chatWithTools } = require('../lib/llm.ts');
const { ownsVoiceSession, consume } = require('../convex/usage.ts');
const { authorizeTurn } = require('../convex/sabatina.ts');
const { PRICING, ANNUAL_MONTHLY_CENTS, ANNUAL_SAVINGS_CENTS, PERIOD, periodKey } = require('../lib/plans.ts');
const { verifyProduct } = require('../lib/abacatepay.ts');
const { PRIVATE_FUNCTIONS } = require('../lib/privateFunctions.ts');
const access = require('../convex/access.ts');
const tokens = { a:'a'.repeat(48), b:'b'.repeat(48) };
const records = new Map();
let inserted=0;
const storageDeletes=[];
const files=new Map([['storage:a',new Blob(['%PDF-1.4\nsynthetic'],{type:'application/pdf'})]]);
function query(table) {
 const filters=[];
 const q={
  eq(k,v){filters.push([k,v]);return q},
  withIndex(_name,fn){fn(q);return q},
  order(){return q},
  async collect(){return [...records.values()].filter(r=>r._table===table&&filters.every(([k,v])=>r[k]===v))},
  async unique(){return (await q.collect())[0]??null},
  async first(){return q.unique()},
  async take(n){return (await q.collect()).slice(0,n)},
 };return q;
}
const ctx={db:{
 query,
 async get(id){return records.get(id)??null},
 normalizeId(table,id){return id.startsWith(table+':')?id:null},
 async insert(table,data){assert(!('token' in data),'session token must never be persisted');assert(!('secret' in data),'server credential must never be persisted');const id=table+':new'+(++inserted);records.set(id,{...data,_id:id,_table:table});return id},
 async patch(id,patch){records.set(id,{...records.get(id),...patch})},
 async delete(id){records.delete(id)},
},storage:{
 async get(id){return files.get(id)??null},
 async store(blob){const id='storage:new'+(++inserted);files.set(id,blob);return id},
 async delete(id){storageDeletes.push(id);files.delete(id)},
}};
function seed(table,id,data){records.set(id,{...data,_id:id,_table:table})}
const denied=async fn=>assert.rejects(fn,/Acesso negado/);
let passed=0;
async function test(name,fn){await fn();passed++;console.log('PASS '+name)}
(async()=>{
 process.env.NOTIFY_SECRET='synthetic-test-server';
 for(const who of ['a','b']){
  const hash=Buffer.from(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(tokens[who]))).toString('hex');
  seed('profiles','profiles:'+who,{email:who+'@example.invalid',name:who,plan:'free'});
  seed('sessions','sessions:'+who,{email:who+'@example.invalid',tokenHash:hash,expiresAt:Date.now()+60000});
 }
 seed('documents','documents:a',{profileId:'profiles:a',name:'Synthetic PDF',storageId:'storage:a',fileName:'test.pdf',createdAt:Date.now()});
 seed('riders','riders:b',{profileId:'profiles:b',members:[]});
 seed('leads','leads:b',{profileId:'profiles:b',status:'novo'});
 seed('voiceSessions','voiceSessions:a',{profileId:'profiles:a',agentId:'agentSyntheticA',startedAt:Date.now()});
 await test('all 46 guarded API handlers reject missing credentials before work',async()=>{
   for(const ref of PRIVATE_FUNCTIONS){
    const [mod,name]=ref.split(':');
    const handler=require('../convex/'+mod+'.ts')[name]._handler;
    const actionCtx={...ctx,runQuery:async(r,args)=>{
      assert.equal(getFunctionName(r),'access:authorize');return access.authorize._handler(ctx,args);
    }};
    await denied(()=>handler(actionCtx,{}));
   }
 });
 const list=a=>documents.listForProfile._handler(ctx,a);
 await test('anonymous cannot list documents',()=>denied(()=>list({profileId:'profiles:a'})));
 await test('invalid session cannot list documents',()=>denied(()=>list({profileId:'profiles:a',token:'invalid'})));
 await test('other account cannot list documents',()=>denied(()=>list({profileId:'profiles:a',token:tokens.b})));
 await test('owner lists metadata without public URL or storage ID',async()=>{const rows=await list({profileId:'profiles:a',token:tokens.a});assert.equal(rows.length,1);assert.equal(rows[0].hasFile,true);assert(!('storageId' in rows[0]));assert(!('url' in rows[0]))});
 await test('other account cannot alter document',()=>denied(()=>documents.update._handler(ctx,{token:tokens.b,id:'documents:a',name:'attacker'})));
 await test('other account cannot delete document or blob',async()=>{await denied(()=>documents.remove._handler(ctx,{token:tokens.b,id:'documents:a'}));assert.equal(storageDeletes.length,0);assert(records.has('documents:a'))});
 await test('server credential not accepted when unset',async()=>{const secret=process.env.NOTIFY_SECRET;delete process.env.NOTIFY_SECRET;await denied(()=>assertOwned(ctx,{secret:''},{profileId:'profiles:a'}));process.env.NOTIFY_SECRET=secret});
 await test('owner cannot combine own profile with another account record',()=>denied(()=>riders.upsert._handler(ctx,{token:tokens.a,profileId:'profiles:a',id:'riders:b',name:'x',members:[],inputs:[]})));
 await test('pending payload cannot modify another account lead',()=>denied(()=>pending.propose._handler(ctx,{token:tokens.a,profileId:'profiles:a',type:'move_lead_stage',label:'x',payload:{leadId:'leads:b',stage:'fechado'}})));
 await test('server route can access authorized data without persisting credentials',async()=>{await riders.addMessage._handler(ctx,{secret:process.env.NOTIFY_SECRET,profileId:'profiles:a',role:'user',text:'synthetic'});assert.equal((await query('coachMessages').collect()).length,1)});
 await test('other account cannot stop/read a voice session',async()=>{assert.equal(await ownsVoiceSession._handler(ctx,{token:tokens.b,agentId:'agentSyntheticA'}),false);assert.equal(await ownsVoiceSession._handler(ctx,{token:tokens.a,agentId:'agentSyntheticA'}),true)});
 const handlers={'documents:readFile':documents.readFile,'documents:recordDownload':documents.recordDownload,'documents:uploadProfile':documents.uploadProfile,'documents:createWithFile':documents.createWithFile};
 const httpCtx={...ctx,runQuery:async(ref,args)=>handlers[getFunctionName(ref)]._handler(ctx,args),runMutation:async(ref,args)=>handlers[getFunctionName(ref)]._handler(ctx,args)};
 const downloadReq=token=>new Request('https://example.convex.site/documents/download',{method:'POST',headers:{...(token?{Authorization:'Bearer '+token}:{}),'Content-Type':'application/json',Origin:'https://editalhacker.jazzautomations.com.br'},body:JSON.stringify({id:'documents:a'})});
 await test('download rejects anonymous request',async()=>assert.equal((await docHttp.download._handler(httpCtx,downloadReq())).status,401));
 await test('download rejects other account',async()=>assert.equal((await docHttp.download._handler(httpCtx,downloadReq(tokens.b))).status,403));
 await test('download authenticates owner, returns attachment and no-store',async()=>{const r=await docHttp.download._handler(httpCtx,downloadReq(tokens.a));assert.equal(r.status,200);assert.match(r.headers.get('cache-control'),/no-store/);assert.match(r.headers.get('content-disposition'),/attachment/);assert.equal(r.headers.get('x-content-type-options'),'nosniff');assert.match(await r.text(),/%PDF/)});
 await test('upload rejects anonymous before storing bytes',async()=>{const size=files.size;const r=await docHttp.upload._handler(httpCtx,new Request('https://example.convex.site/documents/upload',{method:'POST',body:'x'}));assert.equal(r.status,401);assert.equal(files.size,size)});
 await test('authenticated upload belongs to session, not submitted profile',async()=>{const form=new FormData();form.set('file',new Blob(['%PDF-1.4\nsynthetic']), 'test.pdf');form.set('name','Test');form.set('profileId','profiles:b');const r=await docHttp.upload._handler(httpCtx,new Request('https://example.convex.site/documents/upload',{method:'POST',headers:{Authorization:'Bearer '+tokens.a},body:form}));assert.equal(r.status,200,await r.clone().text());const {id}=await r.json();assert.equal(records.get(id).profileId,'profiles:a')});
 await test('file extension alone cannot make HTML a PDF',async()=>assert.equal(documentContentType('fake.pdf',new TextEncoder().encode('<html>script')),null));
 await test('stream size bound works without content-length',async()=>{let cancelled=false;const r=new Request('https://example.invalid',{method:'POST',duplex:'half',body:new ReadableStream({start(c){c.enqueue(new Uint8Array(10));c.enqueue(new Uint8Array(10))},cancel(){cancelled=true}})});await assert.rejects(()=>readLimited(r,15),/TOO_LARGE/);assert(cancelled)});
 await test('rotating legacy URLs preserves shared files until last reference moves',async()=>{
   seed('documents','documents:shared',{profileId:'profiles:a',storageId:'storage:a',name:'shared'});
   files.set('storage:newA',files.get('storage:a'));
   const first=await documents.replaceFile._handler(ctx,{id:'documents:a',previous:'storage:a',next:'storage:newA'});
   assert.deepEqual(first,{replaced:true,retired:false});assert(files.has('storage:a'));
   files.set('storage:newB',files.get('storage:a'));
   const second=await documents.replaceFile._handler(ctx,{id:'documents:shared',previous:'storage:a',next:'storage:newB'});
   assert.deepEqual(second,{replaced:true,retired:true});assert(!files.has('storage:a'));assert.match(await files.get('storage:newA').text(),/%PDF/);
 });
 await test('token cost counts cached input and reports unknown usage honestly',async()=>{const u=tokenUsage({usage:{prompt_tokens:10000,completion_tokens:1000,prompt_tokens_details:{cached_tokens:4000}}},'gateway','openai/gpt-4.1-mini');assert.equal(estimateTokenUsd(u),.0044);assert.equal(estimateTokenUsd(tokenUsage({},'x','gpt-4o-mini')),null);assert.equal(estimateTokenUsd({...u,model:'unpriced-model'}),null)});
 await test('coach records every paid round, not only final answer',async()=>{
   const oldFetch=global.fetch;const original={...process.env};const observed=[];let round=0;
   for(const k of ['AI_GATEWAY_API_KEY','VERCEL','GROQ_API_KEY','OPENAI_API_KEY'])delete process.env[k];
   process.env.LLM_API_KEY='synthetic';process.env.LLM_BASE_URL='https://llm.example.invalid';process.env.LLM_MODEL='gpt-4o-mini';
   global.fetch=async()=>new Response(JSON.stringify({usage:{prompt_tokens:1000,completion_tokens:500},choices:[{message:++round<4?{role:'assistant',content:null,tool_calls:[{id:'call'+round,type:'function',function:{name:'synthetic_tool',arguments:'{}'}}]}:{role:'assistant',content:'done'}}]}),{headers:{'Content-Type':'application/json'}});
   try{
     const result=await chatWithTools([{role:'user',content:'synthetic'}],[],async()=> 'synthetic result',undefined,u=>observed.push(u));
     assert.equal(result.reply,'done');assert.equal(result.actionsRun.length,3);assert.equal(observed.length,4);
     assert(observed.every(u=>u.inputTokens===1000&&u.outputTokens===500&&u.provider==='primary'));
   }finally{global.fetch=oldFetch;for(const k of Object.keys(process.env))if(!(k in original))delete process.env[k];Object.assign(process.env,original)}
 });
 await test('annual pricing grants two months discount and one-off is exactly R$50',async()=>{
   assert.equal(PRICING.sabatinaCents,5000);assert(ANNUAL_MONTHLY_CENTS<PRICING.monthlyCents);assert.equal(ANNUAL_SAVINGS_CENTS,2*PRICING.monthlyCents);
 });
 await test('free account needs a paid unlock even before its first sabatina',async()=>{
   const denied=await authorizeTurn._handler(ctx,{token:tokens.a,opportunityId:'opportunities:test'});assert.equal(denied.reason,'payment');
   seed('unlockedEdits','unlockedEdits:a',{profileId:'profiles:a',opportunityId:'opportunities:test'});
   assert.equal((await authorizeTurn._handler(ctx,{token:tokens.a,opportunityId:'opportunities:test'})).ok,true);
   assert.equal((await authorizeTurn._handler(ctx,{token:tokens.b,opportunityId:'opportunities:test'})).reason,'payment');
 });
 await test('coach allowance is monthly and cannot exceed its paid limit',async()=>{
   assert.equal(PERIOD.coach_msg,'mes');records.get('profiles:a').plan='manager';
   seed('usage','usage:boundary',{profileId:'profiles:a',kind:'coach_msg',period:periodKey('coach_msg'),used:299});
   assert.equal((await consume(ctx,'profiles:a','coach_msg')).ok,true);
   assert.equal((await consume(ctx,'profiles:a','coach_msg')).ok,false);
 });
 await test('catalog price and cycle must match before checkout',async()=>{
   const old=global.fetch;process.env.ABACATEPAY_API_KEY='synthetic';
   try {
    global.fetch=async()=>new Response(JSON.stringify({success:true,data:{price:9900,currency:'BRL',cycle:'MONTHLY',status:'ACTIVE'}}));
    await verifyProduct('synthetic-product',9900,'MONTHLY');
    await assert.rejects(()=>verifyProduct('synthetic-product',4990,'MONTHLY'),/oferta publicada/);
    await assert.rejects(()=>verifyProduct('synthetic-product',9900,'ANNUALLY'),/oferta publicada/);
   } finally {global.fetch=old;delete process.env.ABACATEPAY_API_KEY;}
 });
 console.log(`${passed} security/cost/pricing checks passed; synthetic records only.`);
})().catch(e=>{console.error(e);process.exitCode=1});
