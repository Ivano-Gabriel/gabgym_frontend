export function pageTop(){
 const options={top:0,behavior:'instant'};
 document.scrollingElement?.scrollTo?.(options);
 document.getElementById('root')?.scrollTo?.(options);
}
