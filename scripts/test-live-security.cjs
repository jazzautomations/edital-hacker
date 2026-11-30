// Real backend checks using only temporary synthetic accounts and a synthetic PDF.
const assert = require('node:assert/strict');
const { ConvexHttpClient } = require('convex/browser');
const { makeFunctionReference } = require('convex/server');
const { PDFDocument } = require('pdf-lib');
const { createHash } = require('node:crypto');
process.loadEnvFile('.env.local');
const isProd = process.argv.includes('--prod');
const client = new ConvexHttpClient(isProd ? 'https://greedy-curlew-394.convex.cloud' : process.env.SECURITY_TEST_CONVEX_URL || process.env.NEXT_PUBLIC_CONVEX_URL);
const serverSecret = isProd ? require('node:child_process').execFileSync('node_modules/.bin/convex',['env','get','NOTIFY_SECRET','--prod'],{encoding:'utf8',stdio:['ignore','pipe','pipe']}).trim() : process.env.SECURITY_TEST_SECRET || process.env.NOTIFY_SECRET;
const site = client.url.replace('.convex.cloud', '.convex.site');
const ref = makeFunctionReference;
const accounts = [];
let stage = 'start';
(async () => {
 try {
  for (const suffix of ['a','b']) {
   stage='create synthetic session';
   const email=`qa-security-${Date.now()}-${suffix}@example.invalid`;
   const { token }=await client.action(ref('auth:serverSession'),{email,secret:serverSecret});
   accounts.push({token});
   const id=await client.mutation(ref('profiles:upsert'),{token,name:'Teste de segurança '+suffix,personType:'Pessoa Física',artAreas:['Música']});
   accounts.at(-1).id=id;
  }
  const [a,b]=accounts;
  stage='reject anonymous and cross-account API access';
  await assert.rejects(()=>client.query(ref('documents:listForProfile'),{profileId:a.id}));
  await assert.rejects(()=>client.query(ref('documents:listForProfile'),{profileId:a.id,token:b.token}));
  assert.deepEqual(await client.query(ref('documents:listForProfile'),{profileId:a.id,token:a.token}),[]);
  console.log('PASS real API requires owner session');
  stage='upload synthetic PDF';
  const pdf=await PDFDocument.create();pdf.addPage().drawText('Synthetic security check - no personal data');
  const bytes=await pdf.save();const form=new FormData();
  form.set('file',new Blob([bytes],{type:'application/pdf'}),'synthetic.pdf');form.set('name','Synthetic check');form.set('kind','outros');form.set('profileId',b.id);
  const upload=await fetch(site+'/documents/upload',{method:'POST',headers:{Authorization:'Bearer '+a.token},body:form});
  assert.equal(upload.status,200);const {id}=await upload.json();
  stage='check sanitized owner metadata';
  const docs=await client.query(ref('documents:listForProfile'),{profileId:a.id,token:a.token});
  assert.equal(docs.length,1);assert.equal(docs[0]._id,id);assert.equal(docs[0].profileId,a.id);assert.equal(docs[0].hasFile,true);
  assert(!('url' in docs[0]));assert(!('storageId' in docs[0]));
  console.log('PASS real upload binds session owner and hides storage capability');
  if(process.argv.includes('--browser')) {
    stage='browser owner session and download';
    const output=require('node:child_process').execFileSync('python3',['scripts/test-documents-ui.py'],{input:JSON.stringify({token:a.token}),encoding:'utf8',stdio:['pipe','pipe','pipe']});
    console.log(output.trim());
  }
  const download=token=>fetch(site+'/documents/download',{method:'POST',headers:{...(token?{Authorization:'Bearer '+token}:{}),'Content-Type':'application/json',Origin:'https://editalhacker.jazzautomations.com.br'},body:JSON.stringify({id})});
  stage='check real download access and bytes';
  assert.equal((await download()).status,401);assert.equal((await download(b.token)).status,403);
  const response=await download(a.token);assert.equal(response.status,200);assert.match(response.headers.get('cache-control'),/no-store/);assert.equal(response.headers.get('access-control-allow-origin'),'https://editalhacker.jazzautomations.com.br');
  const sha=b=>createHash('sha256').update(b).digest('hex');
  assert.equal(sha(Buffer.from(await response.arrayBuffer())),sha(bytes));
  console.log('PASS real download rejects outsider and preserves original PDF bytes');
  stage='check mutation isolation';
  await assert.rejects(()=>client.mutation(ref('documents:remove'),{id,token:b.token}));
  assert.equal((await client.query(ref('documents:listForProfile'),{profileId:a.id,token:a.token})).length,1);
  await client.mutation(ref('documents:remove'),{id,token:a.token});
  assert.equal((await download(a.token)).status,403);
  console.log('PASS real deletion restricted to owner, subsequent download denied');
 } finally {
  for (const a of accounts) await client.mutation(ref('profiles:deleteAccount'),{token:a.token});
  console.log('Temporary synthetic accounts removed. No AI calls or external messages.');
 }
})().catch(e=>{console.error('FAIL at '+stage+' ('+e.name+'); details suppressed to protect session credentials.');process.exitCode=1});
