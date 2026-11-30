// Price catalog setup. --apply creates new SKUs; existing products/contracts remain intact.
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
process.loadEnvFile('.env.local');
const cli='node_modules/.bin/convex';
const prod=process.argv.includes('--prod'), apply=process.argv.includes('--apply');
const env=(name)=>execFileSync(cli,['env','get',name,...(prod?['--prod']:[])],{encoding:'utf8',stdio:['ignore','pipe','pipe']}).trim();
const catalog=[
 {env:'ABACATE_PRODUCT_UNLOCK_V2',externalId:'manager-edital-50-20261130',name:'Manager - Sabatina de um edital',price:5000,currency:'BRL'},
 {env:'ABACATE_PRODUCT_MANAGER_MONTHLY_V2',externalId:'manager-mensal-99-20261130',name:'Manager - Mensal',price:9900,currency:'BRL',cycle:'MONTHLY'},
 {env:'ABACATE_PRODUCT_MANAGER_ANNUAL_V2',externalId:'manager-anual-990-20261130',name:'Manager - Anual',price:99000,currency:'BRL',cycle:'ANNUALLY'},
];
(async()=>{
 const key=env('ABACATEPAY_API_KEY');
 if(!key||key==='undefined')throw Error('KEY_UNAVAILABLE');
 async function request(path,body){
  const r=await fetch('https://api.abacatepay.com/v2'+path,{method:body?'POST':'GET',headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},...(body?{body:JSON.stringify(body)}:{})});
  const j=await r.json();if(!r.ok||j.success===false)throw Error('PROVIDER_HTTP_'+r.status);return j.data;
 }
 const list=await request('/products/list?limit=100');
 const products=Array.isArray(list)?list:(list?.items??[]);
 const result=[];
 for(const item of catalog){
  const {env:envName,...product}=item;
  let existing=products.find(p=>p.externalId===product.externalId);
  if(!existing&&apply)existing=await request('/products/create',product);
  if(existing){
   if(Number(existing.price)!==product.price||existing.currency!=='BRL'||(existing.cycle??null)!==(product.cycle??null)||existing.status!=='ACTIVE')throw Error('CATALOG_MISMATCH');
   if(apply)execFileSync(cli,['env','set',envName,existing.id,...(prod?['--prod']:[])],{encoding:'utf8',stdio:['ignore','pipe','pipe']});
  }
  result.push({env:envName,id:existing?.id??null,price:product.price,cycle:product.cycle??null,action:existing?'ready':apply?'created':'would-create'});
 }
 if(apply)fs.writeFileSync('/tmp/manager-pricing-catalog-'+(prod?'prod':'dev')+'.json',JSON.stringify(result,null,2),{mode:0o600});
 console.log(JSON.stringify({environment:prod?'production':'development',applied:apply,products:result},null,2));
})().catch(e=>{console.error('Pricing setup failed: '+e.message);process.exitCode=1});
