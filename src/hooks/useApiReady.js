// Retain the form interface while removing the old blocking warmup.
export function useApiReady(){
  return {ready:true,checking:false,status:'ready'};
}
