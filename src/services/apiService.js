import {beginRequest} from '../components/NetworkStatus';
import {createClient} from '@supabase/supabase-js';
import {clearAuthSession} from '../utils/auth';
import {url,publishableKey} from './project';

const storageKey='gabgym-auth-v2';
const client=createClient(url,publishableKey,{auth:{
  storageKey,flowType:"pkce",persistSession:true,autoRefreshToken:true,detectSessionInUrl:false
}});
function failure(status){
  return Object.assign(new Error('Falha na operação do GabGym'),{response:{status}});
}
export async function rpc(fn,params){
  const end=beginRequest();
  try{
  const {data,error,status}=await client.rpc(fn,params);
  if(error)throw failure(status||503);
  return {data};
  }finally{end();}
}
const act=(op,p={})=>rpc('gym_action',{op,p});
const catalog=section=>rpc('gym_catalog',{section});
const normalize=value=>value.trim().toLowerCase();
const identifier=name=>'gg-'+normalize(name).replaceAll('.','+')+'@users.invalid';

// Only a UI marker is kept in the tab. Supabase manages the real credentials.
function remember(session,profile){
  sessionStorage.setItem('authToken',session.user.id);
  sessionStorage.setItem('role',profile.role);
  localStorage.setItem('userId',String(profile.id));
  localStorage.setItem('username',profile.username);
}
const googleKey='gg:google';
const hasGoogle=user=>user?.identities?.some(i=>i.provider==='google');
let settings;
export async function googleStatus(link){
  if(typeof fetch!=='function')return null;
  settings??=fetch(url+'/auth/v1/settings',{headers:{apikey:publishableKey}})
    .then(r=>r.ok?r.json():null).catch(()=>null);
  if(!(await settings)?.external?.google){settings=null;return null;}
  return link&&hasGoogle((await client.auth.getSession()).data.session?.user)?'linked':'ready';
}
export async function startGoogle(role,link){
  const uid=link?sessionStorage.getItem('authToken'):null;
  if(link&&(!uid||(await client.auth.getUser()).data.user?.id!==uid))throw failure(401);
  const options={redirectTo:window.location.origin+'/auth/google',skipBrowserRedirect:true,queryParams:{prompt:'select_account'}};
  const {data,error}=await client.auth[link?'linkIdentity':'signInWithOAuth']({provider:'google',options});
  if(error||!data?.url)throw failure(503);
  sessionStorage.setItem(googleKey,JSON.stringify({role,uid,time:Date.now(),flowId:data.flowId}));
  window.location.assign(data.url);
}
export async function finishGoogle(code){
  const flow=JSON.parse(sessionStorage.getItem(googleKey)||'null');
  sessionStorage.removeItem(googleKey);
  if(!code||!flow||Date.now()-flow.time>900000)throw failure(401);
  const {data,error}=await client.auth.exchangeCodeForSession(code,flow.flowId?{flowId:flow.flowId}:undefined);
  if(error||!data?.session)throw failure(401);
  const {user}=data.session;
  if(!hasGoogle(user)||(flow.uid&&user.id!==flow.uid)){
    await logoutUser();
    throw failure(401);
  }
  sessionStorage.setItem(googleKey,JSON.stringify({role:flow.role,setup:user.id}));
  return restoreSession();
}
export async function createGoogleProfile(handle,kind,uid){
  const {data:{session}}=await client.auth.getSession();
  if(!uid||session?.user.id!==uid)throw failure(401);
  const {data}=await rpc('gym_google',{handle,kind});
  remember(session,data);
  sessionStorage.removeItem(googleKey);
  return data.role;
}
export async function restoreSession(){
  sessionStorage.removeItem('authToken');
  sessionStorage.removeItem('role');
  const {data:{session}}=await client.auth.getSession();
  if(!session){clearAuthSession();return;}
  const {data}=hasGoogle(session.user)
    ?await rpc('gym_google',{handle:null,kind:null}):await act('profile');
  if(!data){
    clearAuthSession();
    const pending=JSON.parse(sessionStorage.getItem(googleKey)||'null');
    return {setup:session.user.id,role:pending?.setup===session.user.id?pending.role:'ALUNO'};
  }
  sessionStorage.removeItem(googleKey);
  remember(session,data);
  return {role:data.role};
}
window.addEventListener('storage',event=>{
  if(event.key!==storageKey)return;
  const identity=raw=>{try{return JSON.parse(raw)?.user?.id;}catch{return null;}};
  if(identity(event.oldValue)!==identity(event.newValue))window.location.reload();
});
export async function logoutUser(){
  try{await client.auth.signOut({scope:'local'});}
  finally{localStorage.removeItem(storageKey);clearAuthSession();}
}
export async function loginUser({username,password}){
  const {data:{session},error}=await client.auth.signInWithPassword({email:identifier(username),password});
  if(error||!session)throw failure(error?.status===400?401:error?.status||503);
  try{
    const {data}=await act('profile');
    remember(session,data);
    return {data:{...data,userId:data.id}};
  }catch(err){await logoutUser();throw err;}
}
async function register({username,password},role){
  const response=await fetch(url+'/functions/v1/gym-signup',{
    method:'POST',headers:{apikey:publishableKey,'Content-Type':'application/json'},
    body:JSON.stringify({username:normalize(username),password,role})
  });
  if(!response.ok)throw failure(response.status);
  return {data:{role}};
}
export const registerUser=data=>register(data,'ALUNO');
export const registerProfessional=data=>register(data,'PERSONAL');
export const getCurrentUser=()=>act('profile');
export const getUser=userId=>act('profile',{userId});
export const updateUser=(userId,data)=>act('profile.save',{...data,userId});
export const getAtividades=userId=>act('history',{userId});
export const addAtividade=(userId,data)=>act('log.add',{...data,userId});
export const getMuscleGroups=()=>catalog('groups');
export const getExercises=()=>catalog('exercises');
export const getExerciseById=async id=>{
  const data=(await getExercises()).data.find(x=>String(x.id)===String(id));
  if(!data)throw failure(404);
  return {data};
};
export const getFoodCategories=()=>catalog('categories');
export const getFoods=()=>catalog('foods');
export const getDiaryLogs=(userId,date)=>act('logs',{userId,date});
export const addDiaryLog=data=>act('log.add',data);
export const deleteDiaryLog=id=>act('log.delete',{id});
export const getMetas=userId=>act('goals',{userId});
export const createMeta=data=>act('goal.add',data);
export const updateMetaStatus=(id,{status})=>act('goal.status',{id,status});
export const getPersonalConnection=()=>act('connection');
export const requestPersonal=username=>act('connect',{username});
export const revokePersonal=()=>act('disconnect');
export const getCoachStudents=()=>act('students');
export const decideCoachRequest=(student,decision)=>act('decide',{student,decision});
export const getCoachDay=(student,date)=>act('day',{student,date});
export const getPersonalTimeline=student=>act('timeline',{student});
export const postPersonalMessage=(student,kind,content)=>act('message',{student,kind,content});
export const decidePersonalPlan=(student,id,decision)=>act('plan',{student,id,decision});
export const getExperiencePreferences=()=>act('preferences');
export const updateExperiencePreferences=data=>act('preferences.save',data);
// No network preflight is needed before submitting a form.
export const warmUpApi=()=>{};
export const ensureApiReady=async()=>true;

export async function pupilAccess(params){
  const headers={apikey:publishableKey,'Content-Type':'application/json'};
  if(['create','renew'].includes(params.op)){
    const {data:{session}}=await client.auth.getSession();
    if(!session)throw failure(401);
    headers.Authorization='Bearer '+session.access_token;
  }
  const res=await fetch(url+'/functions/v1/gym-pupil',{method:'POST',headers,body:JSON.stringify(params)});
  if(!res.ok)throw failure(res.status);
  return res.json();
}
