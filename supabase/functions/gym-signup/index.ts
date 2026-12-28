// The only elevated operation is enrollment. The client never receives the admin key.
const url=Deno.env.get('SUPABASE_URL')!;
const secret=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const headers={apikey:secret,Authorization:'Bearer '+secret,'Content-Type':'application/json'};
const cors={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'apikey, content-type, authorization, x-client-info','Access-Control-Allow-Methods':'POST, OPTIONS'};
const reply=(status:number)=>Response.json({ok:status===201},{status,headers:cors});

Deno.serve(async req=>{
  if(req.method==='OPTIONS')return new Response('ok',{headers:cors});
  if(req.method!=='POST')return reply(405);
  if(!req.headers.get('apikey'))return reply(401);
  try{
    if(Number(req.headers.get('content-length'))>2048)return reply(400);
    const {username,password,role}=await req.json();
    if(typeof username!=='string'||!/^[a-z0-9_.-]{3,40}$/.test(username)||
       typeof password!=='string'||password.length<10||new TextEncoder().encode(password).length>72||
       !['ALUNO','PERSONAL'].includes(role))return reply(400);
    const ip=req.headers.get('cf-connecting-ip')||req.headers.get('x-forwarded-for')?.split(',').at(-1)?.trim()||'shared';
    const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(ip+secret));
    const bucket_key=Array.from(new Uint8Array(hash)).join('-');
    const limiter=await fetch(url+'/rest/v1/rpc/gym_signup_limit',{method:'POST',headers,body:JSON.stringify({bucket_key})});
    if(!limiter.ok)return reply(503);
    if(await limiter.json()!==true)return reply(429);
    // Reserved, non-deliverable identifier for username/password accounts.
    const email='gg-'+username.replaceAll('.','+')+'@users.invalid';
    const user=await fetch(url+'/auth/v1/admin/users',{method:'POST',headers,body:JSON.stringify({
      email,password,email_confirm:true,app_metadata:{gym_role:role,gym_name:username}
    })});
    if(user.ok)return reply(201);
    const error=await user.json();
    return reply(['email_exists','user_already_exists'].includes(error.code)?409:user.status===429?429:user.status>=500?503:400);
  }catch{return reply(400);}
});
