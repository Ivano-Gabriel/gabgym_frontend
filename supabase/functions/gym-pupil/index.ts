// Auth is verified by gym_action for staff. Activation requires a single-use ticket.
const url=Deno.env.get('SUPABASE_URL')!;
const key=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const cors={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'apikey, content-type, authorization, x-client-info','Access-Control-Allow-Methods':'POST, OPTIONS','Cache-Control':'no-store'};
const reply=(status:number,data:object={})=>Response.json(data,{status,headers:cors});
const random=()=>btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(18)))).replaceAll('+','-').replaceAll('/','_');
const digest=async(text:string)=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text)))).map(x=>x.toString(16).padStart(2,'0')).join('');
const call=(path:string,data:object,auth='Bearer '+key,method='POST')=>fetch(url+path,{
 method,headers:{apikey:key,Authorization:auth,'Content-Type':'application/json'},body:method==='GET'?undefined:JSON.stringify(data)
});
Deno.serve(async req=>{
 if(req.method==='OPTIONS')return new Response('ok',{headers:cors});
 if(req.method!=='POST')return reply(405);
 try{
   const raw=await req.text();if(raw.length>2048)return reply(400);
   const {op,username,name,code,password,consent}=JSON.parse(raw);
   if(typeof username!=='string'||!/^[a-z0-9_.-]{3,40}$/.test(username))return reply(400);
   const limit=async(bucket:string)=>{
     const r=await call('/rest/v1/rpc/gym_signup_limit',{bucket_key:await digest('pupil:'+bucket+key)});
     return r.ok&&await r.json()===true;
   };
   const activate=(op:string,proof:string,actor?:string)=>call('/rest/v1/rpc/gym_activation',{op,handle:username,proof,actor});
   if(op==='create'||op==='renew'){
     const auth=req.headers.get('authorization');
     if(!auth?.startsWith('Bearer '))return reply(401);
     const identity=await call('/auth/v1/user',{},auth,'GET');
     if(!identity.ok)return reply(401);
     const {id,app_metadata}=await identity.json();
     if(!id||app_metadata?.gym_role!=='PERSONAL')return reply(403);
     const profile=await call('/rest/v1/rpc/gym_action',{op:'profile',p:{}},auth);
     if(!profile.ok||(await profile.json()).role!=='PERSONAL')return reply(403);
     if(!await limit('trainer:'+id))return reply(429);
     const ticket='GG-'+random();
     const proof=await digest(ticket);
     if(op==='renew'){
       const updated=await activate('renew',proof,id);
       return updated.ok?reply(200,{ticket}):reply(403);
     }
     if(typeof name!=='string'||!name.trim()||name.length>80)return reply(400);
     const user=await call('/auth/v1/admin/users',{
       email:'gg-'+username.replaceAll('.','+')+'@users.invalid',password:random()+random(),email_confirm:true,
       app_metadata:{gym_name:username,gym_role:'ALUNO',initial_name:name.trim(),initial_trainer:id,initial_ticket:proof}
     });
     if(user.ok)return reply(201,{ticket});
     const err=await user.json();
     return reply(['email_exists','user_already_exists'].includes(err.code)?409:user.status===429?429:503);
   }
   if(!['check','claim'].includes(op)||typeof code!=='string'||!/^GG-[A-Za-z0-9_-]{24}$/.test(code))return reply(400);
   if(op==='claim'&&(consent!==true||typeof password!=='string'||password.length<10||new TextEncoder().encode(password).length>72||password===code))return reply(400);
   const ip=req.headers.get('cf-connecting-ip')||req.headers.get('x-forwarded-for')?.split(',').at(-1)?.trim()||'shared';
   if(!await limit('claim:'+ip))return reply(429);
   const proof=await digest(code);
   const valid=await activate(op,proof);
   if(!valid.ok)return reply(401);
   const {uid,trainer}=await valid.json();
   if(op==='check')return reply(200,{trainer});
   const saved=await call('/auth/v1/admin/users/'+uid,{password},'Bearer '+key,'PUT');
   if(!saved.ok){
     await activate('release',proof);
     return reply(saved.status>=500?503:400);
   }
   await activate('finish',proof);
   return reply(200,{ok:true});
 }catch{return reply(503);}
});
