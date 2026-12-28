import {toast} from 'react-toastify';

// Let the latest milestone replace a routine confirmation, but leave errors visible.
export function feedback(message,type='success',options={}){
 const id='gg-daily-feedback';
 const config={autoClose:2800,...options};
 if(toast.isActive?.(id)){
  toast.update(id,{...config,type,render:message,delay:0,icon:config.icon??null,className:config.className??null});
 }else{
  toast[type](message,{...config,toastId:id});
 }
}
