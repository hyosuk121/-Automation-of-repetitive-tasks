// Private, owner-scoped cache. Authentication still runs on every network refresh.
export function createAviationCache(fetcher,{now=Date.now,ttl=60000,storage=null,owner=''}={}){
 const entries=new Map(),listeners=new Map();let generation=0;
 const key='aviation-cache-v1:'+owner;
 try{const saved=JSON.parse(storage?.getItem(key)||'null');if(saved&&now()-saved.savedAt<86400000)entries.set('/aviation/portal',{value:saved.value,at:0});}catch{}
 function emit(path,value,error){for(const [root,fn] of listeners.get(path)||[]){if(!root.isConnected)listeners.get(path).delete(root);else fn(value,error);}}
 function refresh(path){
  let entry=entries.get(path);if(!entry){entry={at:0};entries.set(path,entry);}if(entry.pending)return entry.pending;
  const version=generation;
  entry.pending=Promise.resolve().then(()=>fetcher(path)).then(value=>{
   if(version!==generation)return value;
   const changed=JSON.stringify(entry.value)!==JSON.stringify(value);entry.value=value;entry.at=now();
   if(path==='/aviation/portal')try{storage?.setItem(key,JSON.stringify({savedAt:now(),value}));}catch{}
   if(changed)emit(path,value);else emit(path,undefined,null);
   return value;
  }).catch(error=>{if(version===generation)emit(path,undefined,error);throw error;}).finally(()=>{entry.pending=null;});
  return entry.pending;
 }
 async function read(path,{force=false}={}){
  const entry=entries.get(path);
  if(force||entry?.value===undefined)return refresh(path);
  if(now()-entry.at>=ttl)void refresh(path).catch(()=>{});
  return entry.value;
 }
 function subscribe(path,root,fn){if(!listeners.has(path))listeners.set(path,new Map());const group=listeners.get(path);for(const node of group.keys())if(!node.isConnected)group.delete(node);group.set(root,fn);}
 function clear(){generation++;entries.clear();listeners.clear();try{storage?.removeItem(key);}catch{}}
 async function afterWrite(path){const version=generation;await entries.get(path)?.pending?.catch(()=>{});if(version!==generation)return;return refresh(path);}
 return {read,refresh,afterWrite,subscribe,clear};
}
