import { GOOGLE_CLIENT_ID, GOOGLE_SCOPE } from './config';
type TokenResponse={access_token?:string;expires_in?:number|string;error?:string};
type TokenClient={requestAccessToken:(opts:{prompt:string})=>void};
type GIS={accounts:{oauth2:{initTokenClient:(opts:{client_id:string;scope:string;callback:(r:TokenResponse)=>void;error_callback:()=>void})=>TokenClient;revoke:(token:string,cb:()=>void)=>void}}};
function google(){return (window as unknown as {google?:GIS}).google;}
export function connectGoogle():Promise<{token:string;expires:number}>{
 return new Promise((resolve,reject)=>{
  const start=()=>{try{const g=google();if(!g)throw new Error('Google Identity unavailable');const client=g.accounts.oauth2.initTokenClient({client_id:GOOGLE_CLIENT_ID,scope:GOOGLE_SCOPE,callback:r=>{if(r.error||!r.access_token)reject(new Error(r.error??'No access token'));else resolve({token:r.access_token,expires:Number(r.expires_in)||3600});},error_callback:()=>reject(new Error('Google authorization cancelled or blocked'))});client.requestAccessToken({prompt:'consent'});}catch(e){reject(e)}};
  if(google()){start();return;}
  const script=document.createElement('script');script.src='https://accounts.google.com/gsi/client';script.async=true;script.onload=start;script.onerror=()=>reject(new Error('Cannot load Google Identity'));document.head.appendChild(script);
 });
}
export function revokeGoogle(token:string){google()?.accounts.oauth2.revoke(token,()=>{});}
