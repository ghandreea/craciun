__FAMILY_BACKEND__
const STATIC_FILES = __STATIC_FILES__;
const SHOP_HOSTS=['libris.ro','emag.ro','carturesti.ro','notino.ro','decathlon.ro','ikea.com','altex.ro','flanco.ro','elefant.ro','noriel.ro','bookzone.ro','librex.ro','humanitas.ro','amazon.de','amazon.com','amazon.co.uk','amazon.fr','hm.com','zara.com','aboutyou.ro','fashiondays.ro','answear.ro','sephora.ro','douglas.ro','housebrand.com'];
const BOOK_URL='https://www.libris.ro/carte/middle-england-jonathan-coe/21597967';
const BOOK_SNAPSHOT={title:'Middle England – Jonathan Coe',imageUrl:'/assets/middle-england.jpg',price:null,source:'libris.ro'};
const PREVIEW_CACHE=new Map();
const json=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
function shopURL(value){
  let url;try{url=new URL(value);}catch{throw new Error('Lipește un link complet, care începe cu https://.');}
  if(url.protocol!=='https:'||url.username||url.password||url.port&&url.port!=='443')throw new Error('Pentru preluarea detaliilor, folosește un link https:// către magazin.');
  const host=url.hostname.toLowerCase();
  if(!SHOP_HOSTS.some(h=>host===h||host.endsWith('.'+h)))throw new Error('Nu putem prelua automat detaliile din acest magazin. Completează titlul și imaginea manual.');
  url.hash='';return url;
}
function decodeEntities(value){return String(value||'').replace(/&(#x[\da-f]+|#\d+|amp|quot|apos|lt|gt|nbsp|ndash|mdash|hellip);/gi,(all,key)=>{if(key[0]==='#'){const cp=key[1].toLowerCase()==='x'?parseInt(key.slice(2),16):parseInt(key.slice(1),10);return cp>0&&cp<=0x10ffff?String.fromCodePoint(cp):'';}return {amp:'&',quot:'"',apos:"'",lt:'<',gt:'>',nbsp:' ',ndash:'–',mdash:'—',hellip:'…'}[key.toLowerCase()]||all;});}
function attributes(tag){const result={};for(const m of tag.matchAll(/([a-z_:][\w:.-]*)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/gi))result[m[1].toLowerCase()]=decodeEntities(m[2]??m[3]??m[4]??'');return result;}
const text=value=>decodeEntities(value).replace(/<[^>]*>/g,'').replace(/\s+/g,' ').trim();
function imageURL(value,base){if(!value)return '';try{const u=new URL(String(value),base);if(u.protocol!=='https:'||u.username||u.password||!u.hostname.includes('.')||u.hostname.endsWith('.local')||u.hostname.endsWith('.localhost')||/^\d+(?:\.\d+){3}$/.test(u.hostname)||u.hostname.startsWith('['))return '';return u.href;}catch{return '';}}
function findProduct(node){if(!node||typeof node!=='object')return null;if(Array.isArray(node)){for(const value of node){const p=findProduct(value);if(p)return p;}return null;}const type=node['@type'];if(type==='Product'||Array.isArray(type)&&type.includes('Product'))return node;return findProduct(node['@graph'])||findProduct(node.mainEntity);}
function extractPreview(html,base){
  const meta={};for(const tag of html.match(/<meta\b[^>]*>/gi)||[]){const a=attributes(tag),key=(a.property||a.name||a.itemprop||'').toLowerCase();if(key&&a.content&&!meta[key])meta[key]=a.content;}
  let product=null;for(const match of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi)){const a=attributes(match[1]);if(a.type?.toLowerCase()!=='application/ld+json')continue;try{product=findProduct(JSON.parse(match[2]));if(product)break;}catch{}}
  const pageTitle=html.match(/<title\b[^>]*>([\s\S]*?)<\/title\s*>/i)?.[1];
  const title=text(meta['og:title']||meta['twitter:title']||product?.name||pageTitle||'').slice(0,90);
  let productImage=product?.image;if(Array.isArray(productImage))productImage=productImage[0];if(productImage&&typeof productImage==='object')productImage=productImage.url||productImage.contentUrl;
  const imageCandidates=[meta['og:image:secure_url'],meta['og:image'],meta['og:image:url'],meta['twitter:image'],meta['twitter:image:src'],productImage,meta.image];
  const image=imageCandidates.map(value=>imageURL(value,base)).find(Boolean)||'';
  const offers=Array.isArray(product?.offers)?product.offers[0]:product?.offers;
  const currency=String(offers?.priceCurrency||meta['product:price:currency']||meta['pricecurrency']||'').toUpperCase();
  const rawPrice=offers?.price??offers?.lowPrice??meta['product:price:amount']??meta.price;
  const number=Number(String(rawPrice??'').replace(',','.'));
  const price=currency==='RON'&&rawPrice!==undefined&&rawPrice!==null&&rawPrice!==''&&Number.isFinite(number)&&number>=0&&number<=1000000?number:null;
  return {title,imageUrl:image,price,source:new URL(base).hostname.replace(/^www\./,'')};
}
async function boundedHTML(response){const reader=response.body?.getReader();if(!reader)return '';const chunks=[];let total=0;while(true){const {done,value}=await reader.read();if(done)break;total+=value.length;if(total>1800000){await reader.cancel();throw new Error('Pagina este prea mare pentru preluarea automată. Completează detaliile manual.');}chunks.push(value);}const result=new Uint8Array(total);let offset=0;for(const chunk of chunks){result.set(chunk,offset);offset+=chunk.length;}return new TextDecoder().decode(result);}
const isBook=url=>url.hostname.replace(/^www\./,'')==='libris.ro'&&url.pathname.replace(/\/$/,'')==='/carte/middle-england-jonathan-coe/21597967';
async function fetchPreview(url){
  const controller=new AbortController();const timeout=setTimeout(()=>controller.abort(),9000);let current=url;
  try{
    let response;
    for(let i=0;i<5;i++){
      response=await fetch(current.href,{redirect:'manual',signal:controller.signal,headers:{'User-Agent':'Mozilla/5.0 (compatible; FamilyWishlist/1.0)','Accept':'text/html,application/xhtml+xml','Accept-Language':'ro-RO,ro;q=0.9,en;q=0.7'}});
      if([301,302,303,307,308].includes(response.status)){const location=response.headers.get('Location');await response.body?.cancel();if(!location)throw new Error('Magazinul nu a trimis o pagină de produs.');current=shopURL(new URL(location,current).href);continue;}
      break;
    }
    if(!response?.ok){await response?.body?.cancel();throw new Error('Magazinul nu permite preluarea automată acum. Poți completa detaliile manual.');}
    const type=response.headers.get('Content-Type')||'';if(!/text\/html|application\/xhtml\+xml/i.test(type)){await response.body?.cancel();throw new Error('Acest link nu este o pagină de produs.');}
    const result=extractPreview(await boundedHTML(response),current.href);
    if(isBook(url)){if(!result.title)result.title=BOOK_SNAPSHOT.title;result.imageUrl=BOOK_SNAPSHOT.imageUrl;}
    if(!result.title&&!result.imageUrl)throw new Error('Nu am găsit titlul sau imaginea. Completează-le manual.');
    return {...result,url:url.href};
  }catch(error){
    if(isBook(url))return {...BOOK_SNAPSHOT,url:BOOK_URL,cached:true};
    if(error.name==='AbortError')throw new Error('Magazinul răspunde prea lent. Încearcă din nou sau completează detaliile manual.');
    throw error;
  }finally{clearTimeout(timeout);}
}
async function linkPreview(request){
  if(request.method!=='POST')return json({error:'Folosește formularul de adăugare a unei dorințe.'},405);
  const origin=request.headers.get('Origin');if(origin&&origin!==new URL(request.url).origin)return json({error:'Cerere invalidă.'},403);
  if(!(request.headers.get('Content-Type')||'').includes('application/json'))return json({error:'Cerere invalidă.'},415);
  const body=await request.text();if(body.length>4096)return json({error:'Linkul este prea lung.'},413);
  let input;try{input=JSON.parse(body);}catch{return json({error:'Link invalid.'},400);}
  let url;try{url=shopURL(input.url);}catch(error){return json({error:error.message},422);}
  const cached=PREVIEW_CACHE.get(url.href);if(cached&&cached.until>Date.now())return json(cached.value);
  try{const value=await fetchPreview(url);if(PREVIEW_CACHE.size>40)PREVIEW_CACHE.delete(PREVIEW_CACHE.keys().next().value);PREVIEW_CACHE.set(url.href,{value,until:Date.now()+600000});return json(value);}catch(error){return json({error:error.message||'Nu am putut prelua detaliile. Le poți completa manual.'},422);}
}
export default {
  async fetch(request,env,ctx){
    const url=new URL(request.url);
    const api=await familyAPI(request,env);if(api)return api;
    if(url.pathname==='/api/link-preview')return linkPreview(request);
    if(url.pathname==='/ios.html')return Response.redirect(url.origin+'/',302);
    if(!['GET','HEAD'].includes(request.method))return new Response('Method not allowed',{status:405});
    const path=url.pathname==='/'?'/index.html':url.pathname;
    const file=STATIC_FILES[path];if(!file)return new Response('Pagina nu a fost găsită.',{status:404});
    const bytes=Uint8Array.from(atob(file.body),c=>c.charCodeAt(0));
    return new Response(request.method==='HEAD'?null:bytes,{headers:{'Content-Type':file.type,'Cache-Control':/\.(html|js|css)$/.test(path)?'no-cache':'public, max-age=86400','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Content-Security-Policy':"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' https: data: blob:; font-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'self' https://chatgpt.com https://*.chatgpt.com"}});
  }
};
