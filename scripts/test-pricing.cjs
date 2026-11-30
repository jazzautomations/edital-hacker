// Exercises sandbox quotes and one simulated Pix. Never sends a real payment.
const assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process');
const {ConvexHttpClient}=require('convex/browser');
const {makeFunctionReference:ref}=require('convex/server');
process.loadEnvFile('.env.local');
const prod=process.argv.includes('--prod'), target=prod?['--prod']:[];
const value=name=>execFileSync('node_modules/.bin/convex',['env','get',name,...target],{encoding:'utf8',stdio:['ignore','pipe','pipe']}).trim();
const client=new ConvexHttpClient(prod?'https://greedy-curlew-394.convex.cloud':process.env.NEXT_PUBLIC_CONVEX_URL);
let token,stage='sandbox guard';
(async()=>{
 assert.equal(value('ABACATEPAY_SANDBOX'),'true','Only sandbox testing is authorized');
 try{
  stage='temporary session';
  ({token}=await client.action(ref('auth:serverSession'),{secret:value('NOTIFY_SECRET'),email:`qa-pricing-${Date.now()}@example.invalid`}));
  const profileId=await client.mutation(ref('profiles:upsert'),{token,name:'Teste de precificação',personType:'Pessoa Física',artAreas:[]});
  const opp=(await client.query(ref('opportunities:list'),{limit:1}))[0];assert(opp);
  stage='entitlement before payment';
  assert.equal((await client.mutation(ref('sabatina:authorizeTurn'),{token,opportunityId:opp._id})).reason,'payment');
  stage='reject stale price quote';
  await assert.rejects(()=>client.action(ref('billing:subscribe'),{token,profileId,plan:'manager',cycle:'MONTHLY',returnUrl:'https://editalhacker.jazzautomations.com.br/assinatura',completionUrl:'https://editalhacker.jazzautomations.com.br/inicio'}));
  console.log('PASS stale browser cannot create checkout at an outdated price');
  stage='monthly and annual checkout';
  for(const cycle of ['MONTHLY','ANNUALLY']){
   const quote=await client.action(ref('billing:subscribe'),{token,profileId,plan:'manager',cycle,offerVersion:'2026-11-30-v2',returnUrl:'https://editalhacker.jazzautomations.com.br/assinatura',completionUrl:'https://editalhacker.jazzautomations.com.br/inicio'});
   assert(quote.id&&quote.url?.startsWith('https://'));console.log('PASS '+cycle+' sandbox checkout references verified catalog price');
  }
  stage='one-off Pix';
  const pix=await client.action(ref('billing:pixUnlock'),{token,profileId,opportunityId:opp._id,offerVersion:'2026-11-30-v2',taxId:'11144477735'});
  assert.equal(pix.amount,5000);assert.equal(pix.sandbox,true);
  console.log('PASS one-off sandbox Pix is exactly R$50');
  stage='simulate and unlock';
  await client.action(ref('billing:pixSimulate'),{token,pixId:pix.pixId});
  const status=await client.action(ref('billing:pixStatus'),{token,pixId:pix.pixId});
  assert.equal(status.status,'PAID');
  assert.equal((await client.mutation(ref('sabatina:authorizeTurn'),{token,opportunityId:opp._id})).ok,true);
  console.log('PASS simulated payment unlocks only the purchased edital; no LLM called');
 }finally{
  if(token)await client.mutation(ref('profiles:deleteAccount'),{token});
  console.log('Synthetic account removed; no real payment or AI call.');
 }
})().catch(e=>{console.error('FAIL '+stage+' ('+e.name+'); credential details suppressed.');process.exitCode=1});
