import { create } from 'zustand';
import { db } from '../db/db';
import { buildExportPayload, importJSON, downloadFile } from '../lib/exportImport';
import { generateKey, validKey, listBackups, readBackup, writeBackup, type BackupVersion } from '../lib/sync/cloudBackup';
import { useSettingsStore } from './settingsStore';
export type SyncStatus='disconnected'|'synced'|'dirty'|'syncing'|'error';
interface SyncState{
 status:SyncStatus; lastSyncedAt:string|null; errorText:string|null; key:string|null; versions:BackupVersion[];
 init:()=>Promise<void>; beginConnect:()=>Promise<void>; connectExisting:(key:string)=>Promise<void>; disconnect:()=>Promise<void>;
 syncNow:(opts?:{silent?:boolean})=>Promise<void>; markDirty:()=>void; refresh:()=>Promise<void>; restore:(version:number)=>Promise<void>;
}
const ID='cloudflare-backup-key';
let timer:ReturnType<typeof setTimeout>|null=null;
let generation=0;
let busy=false;
let fingerprint='';
const pending=(key:string)=>localStorage.getItem('45rep-restore-pending')===key;
function clearPending(){localStorage.removeItem('45rep-restore-pending');}
async function persist(key:string){await db.auth.put({id:ID,accessToken:key,expiresAt:'9999-12-31T23:59:59Z'});}
function message(e:unknown){return e instanceof Error?e.message:'Облачная копия недоступна'}
export const useSyncStore=create<SyncState>((set,get)=>({
 status:'disconnected',lastSyncedAt:null,errorText:null,key:null,versions:[],
 init:async()=>{const token=await db.auth.get(ID);if(!token||!validKey(token.accessToken))return;set({key:token.accessToken,status:'dirty'});await get().refresh();},
 beginConnect:async()=>{if(get().key||busy)return;const key=generateKey();await persist(key);clearPending();fingerprint='';set({key,status:'dirty',versions:[],lastSyncedAt:null,errorText:null});await get().syncNow();},
 connectExisting:async(key)=>{key=key.trim().toLowerCase();if(!validKey(key))throw new Error('Ключ должен состоять из 64 шестнадцатеричных символов');if(busy)throw new Error('Дождитесь окончания операции');const data=await listBackups(key);if(!data.backups.length)throw new Error('Копии по этому ключу не найдены');await persist(key);localStorage.setItem('45rep-restore-pending',key);fingerprint='';set({key,versions:data.backups,lastSyncedAt:data.backups[0].created_at,status:'dirty',errorText:null});},
 disconnect:async()=>{if(busy)return;if(timer)clearTimeout(timer);timer=null;await db.auth.delete(ID);fingerprint='';set({key:null,status:'disconnected',versions:[],lastSyncedAt:null,errorText:null});},
 refresh:async()=>{const key=get().key;if(!key)return;try{const data=await listBackups(key);if(get().key!==key)return;set({versions:data.backups,lastSyncedAt:data.backups[0]?.created_at??null,errorText:null});}catch(e){set({status:'error',errorText:message(e)});}},
 markDirty:()=>{if(!get().key)return;generation++;if(!busy)set({status:'dirty'});if(timer)clearTimeout(timer);timer=setTimeout(()=>void get().syncNow({silent:true}),30000);},
 syncNow:async(opts)=>{const key=get().key;if(!key||busy)return;if(pending(key)){set({status:'dirty',errorText:'Сначала восстановите выбранную облачную копию.'});return;}if(!navigator.onLine){set({status:'dirty',errorText:opts?.silent?null:'Нет сети. Записи сохранены на устройстве.'});return;}busy=true;if(timer)clearTimeout(timer);timer=null;const start=generation;set({status:'syncing',errorText:null});try{
 const payload=await buildExportPayload();const signature=JSON.stringify({...payload,updatedAt:'',exportedAt:''});if(signature===fingerprint){set({status:generation===start?'synced':'dirty'});return;}
 const result=await writeBackup(key,payload);fingerprint=signature;set({status:generation===start?'synced':'dirty',lastSyncedAt:result.created_at,errorText:null});await get().refresh();
 }catch(e){set({status:'error',errorText:message(e)});}finally{busy=false;if(generation!==start){if(timer)clearTimeout(timer);timer=setTimeout(()=>void get().syncNow({silent:true}),30000);}}},
 restore:async(version)=>{const key=get().key;if(!key||busy)return;busy=true;if(timer)clearTimeout(timer);timer=null;set({status:'syncing',errorText:null});try{const record=await readBackup(key,version);const p=record.payload as Record<string,unknown>;if(!p||p.schema!==2||!['workouts','wods','movements','oneRepMaxes','bodyWeights'].every(k=>Array.isArray(p[k])))throw new Error('Некорректная копия');const local=await buildExportPayload();downloadFile('45rep-before-restore.json',JSON.stringify(local),'application/json');await importJSON(new File([JSON.stringify(p)],'backup.json',{type:'application/json'}));await useSettingsStore.getState().load();clearPending();fingerprint='';set({status:'dirty'});}catch(e){set({status:'error',errorText:message(e)});throw e;}finally{busy=false;}}
}));
export function notifyDataChanged(){useSyncStore.getState().markDirty();}
