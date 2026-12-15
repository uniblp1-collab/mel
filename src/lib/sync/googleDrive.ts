import { REMOTE_FILE_NAME } from './config';
export class SyncHttpError extends Error { status: number; constructor(status:number,message:string){super(message);this.status=status;this.name='SyncHttpError'} }
const api='https://www.googleapis.com/drive/v3/files';
const upload='https://www.googleapis.com/upload/drive/v3/files';
type DriveFile={id:string;version?:string;modifiedTime?:string};
async function request(url:string,token:string,init:RequestInit={}){
 const res=await fetch(url,{...init,headers:{...init.headers,Authorization:'Bearer '+token}});
 if(!res.ok) throw new SyncHttpError(res.status,'Google Drive: '+res.status);
 return res;
}
async function find(token:string):Promise<DriveFile|null>{
 const q=new URLSearchParams({q:"trashed = false and name = '"+REMOTE_FILE_NAME+"' and mimeType = 'application/json'",fields:'files(id,version,modifiedTime),nextPageToken',orderBy:'modifiedTime desc',pageSize:'100'});
 const res=await request(api+'?'+q,token);
 const data=await res.json() as {files:DriveFile[]};
 if(data.files.length>1) throw new SyncHttpError(409,'Duplicate backups; resolve manually');
 return data.files[0]??null;
}
export async function stat(token:string){const file=await find(token);return file?{revision:file.id+':'+(file.version??file.modifiedTime)}:null;}
export async function pull(token:string):Promise<unknown|null>{const f=await find(token);if(!f)return null;return (await request(api+'/'+encodeURIComponent(f.id)+'?alt=media',token)).json();}
export async function push(token:string,payload:unknown):Promise<void>{
 const f=await find(token);
 if(f){await request(upload+'/'+encodeURIComponent(f.id)+'?uploadType=media',token,{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});return;}
 const boundary='rep_'+crypto.randomUUID();
 const body='--'+boundary+'\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n'+JSON.stringify({name:REMOTE_FILE_NAME,mimeType:'application/json'})+'\r\n--'+boundary+'\r\nContent-Type: application/json\r\n\r\n'+JSON.stringify(payload)+'\r\n--'+boundary+'--';
 await request(upload+'?uploadType=multipart',token,{method:'POST',headers:{'Content-Type':'multipart/related; boundary='+boundary},body});
}
