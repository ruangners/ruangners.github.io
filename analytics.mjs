// Ruang Ners: production-only, privacy-controlled module analytics.
// External scripts are confined to an opaque-origin sandbox. Do not pass
// clinical data, original routes, labels, URLs, search strings or input values.
import {APP_CONFIG,isProductionAuthorized} from './config.mjs';

export const ANALYTICS_ORIGIN='https://ruangners.github.io';
const PREF='rn2:analytics-v1'; // Preserve the previous release's deny/allow.
const MAX_ID_AGE=180*24*60*60*1000;
const MODULES=new Set(['home','askep','workspace','calculator','accreditation','professional','favorites','settings']);
const EVENTS=new Set(['calculator_use','audio_play','pwa_install']);

export function analyticsEligible(config,gate,location){
 return ['background','consent'].includes(config?.analyticsMode)&&isProductionAuthorized(gate,config)&&location.origin===ANALYTICS_ORIGIN&&['/','/index.html'].includes(location.pathname);
}
export function analyticsModule(r){
 if(r==='home'||r==='favorites'||r==='settings')return r;
 if(r==='askep'||r==='diagnoses'||/^(dx|doc|add|assessment|recommend)(\/|$)/.test(r))return 'askep';
 if(/^workspace(\/|$)/.test(r))return 'workspace';
 if(/^roadmap\/calc(\/|$)/.test(r))return 'calculator';
 if(/^accreditation(\/|$)/.test(r))return 'accreditation';
 if(/^professional(\/|$)/.test(r))return 'professional';
 return null;
}

export function createAnalytics({w=window,d=document,n=navigator,config=APP_CONFIG,storage=()=>w.localStorage}={}){
 let eligible=false,frame=null,ready=false,current=null,last=null,preference=null,app=null,routeName='',timer=null,started=false,storageFailed=false;
 const background=config.analyticsMode==='background';
 const browserOptOut=()=>n.globalPrivacyControl===true||n.doNotTrack==='1'||n.doNotTrack==='yes'||w.doNotTrack==='1';
 const validId=id=>typeof id==='string'&&/^\d{1,10}\.\d{1,10}$/.test(id);
 const newId=()=>Array.from(w.crypto.getRandomValues(new Uint32Array(2))).join('.');
 function persist(p){storage().setItem(PREF,JSON.stringify(p));return p;}
 function read({create=false}={}){
  try{
   const raw=storage().getItem(PREF);
   if(raw===null){
    if(!create||!background||browserOptOut())return null;
    // 'auto' records background measurement, NOT explicit consent.
    return persist({choice:'auto',clientId:newId(),createdAt:Date.now()});
   }
   const p=JSON.parse(raw);
   if(p?.choice==='deny')return {choice:'deny'};
   if(!['allow','auto'].includes(p?.choice)||!validId(p.clientId))throw Error('Invalid analytics preference');
   if(p.choice==='auto'&&!background){
    // A previous background default must never count as affirmative permission.
    return null;
   }
   if(browserOptOut())return p;
   const now=Date.now();
   // R1 had no createdAt. Preserve its real opt-in without representing it as
   // new consent. Limit the lifetime of a local pseudonymous browser ID.
   if(!Number.isFinite(p.createdAt))return persist({...p,createdAt:now});
   if(p.createdAt>now||now-p.createdAt>=MAX_ID_AGE)return persist({choice:p.choice,clientId:newId(),createdAt:now});
   return p;
  }catch{storageFailed=true;return null;}
 }
 const active=()=>eligible&&!storageFailed&&!browserOptOut()&&validId(preference?.clientId)&&(preference.choice==='allow'||background&&preference.choice==='auto');
 const canSend=()=>active()&&n.onLine!==false;
 function stop(){if(timer!==null){w.clearTimeout(timer);timer=null;}ready=false;last=null;frame?.remove();frame=null;}
 function send(msg){if(!canSend()||!frame||!ready)return false;try{frame.contentWindow.postMessage(msg,'*');return true;}catch{return false;}}
 function sendPage(){if(!current||current===last)return;if(send({kind:'page',module:current}))last=current;}
 function start(){
  if(!canSend()||frame)return;
  try{
   frame=d.createElement('iframe');frame.id='rn-analytics-frame';frame.hidden=true;frame.tabIndex=-1;
   frame.setAttribute('aria-hidden','true');frame.setAttribute('sandbox','allow-scripts');frame.referrerPolicy='no-referrer';
   frame.src=ANALYTICS_ORIGIN+'/analytics-frame.html';
   d.body.append(frame);
   timer=w.setTimeout(()=>{if(!ready)stop();},10000);
  }catch{stop();}
 }
 function sync(){if(canSend()){start();sendPage();}else stop();}
 function choose(enabled,status){
  try{
   if(enabled&&browserOptOut())return;
   const next=enabled?{choice:'allow',clientId:active()?preference.clientId:newId(),createdAt:active()?preference.createdAt:Date.now()}:{choice:'deny'};
   preference=persist(next);storageFailed=false;sync();refreshUI();
  }catch{stop();preference=null;storageFailed=true;status.textContent='Pilihan tidak dapat disimpan. Statistik dinonaktifkan pada sesi ini.';}
 }
 function refreshUI(){
  if(!app||routeName!=='settings')return;
  app.querySelector('#rn-analytics-choice')?.remove();
  if(!eligible)return;
  const section=d.createElement('section');section.id='rn-analytics-choice';section.className='section';
  const heading=d.createElement('h2');heading.textContent='Privasi & statistik penggunaan';section.append(heading);
  const description=d.createElement('p');description.className='muted';
  description.textContent='Ruang NERS menggunakan Google Analytics untuk statistik kunjungan dan pemanfaatan modul secara umum, termasuk perangkat, wilayah perkiraan dan keterlibatan. Data digunakan dalam laporan evaluasi inovasi, bukan untuk memantau individu. Tidak ada nama pasien, nomor rekam medis, diagnosis spesifik, isian klinis, hasil kalkulator, kata pencarian atau ID ruang kerja yang diteruskan.';
  section.append(description);
  const idInfo=d.createElement('p');idInfo.className='muted';idInfo.textContent='Saat aktif, ID browser acak disimpan lokal hingga 180 hari agar kunjungan berulang dapat diukur. Google menerima informasi teknis koneksi/perangkat ketika layanan statistik bekerja. Pengukuran iklan tidak digunakan. Statistik dapat dimatikan kapan saja tanpa memengaruhi fungsi aplikasi; data statistik yang sudah diterima Google tidak otomatis terhapus.';section.append(idInfo);
  const link=d.createElement('a');link.href='https://policies.google.com/technologies/partner-sites?hl=id';link.target='_blank';link.rel='noopener noreferrer';link.textContent='Cara Google menggunakan data';section.append(link);
  const status=d.createElement('p');status.setAttribute('role','status');status.className='muted';
  status.textContent=browserOptOut()?'Nonaktif — mengikuti pengaturan privasi browser.':storageFailed?'Nonaktif — pilihan lokal tidak dapat dibaca/disimpan.':active()?'Status: statistik diaktifkan.':preference?.choice==='deny'?'Status: statistik dinonaktifkan.':'Status: statistik belum diaktifkan.';
  section.append(status);
  const row=d.createElement('div');row.className='row';section.append(row);
  for(const [enabled,label] of [[true,'Aktifkan statistik'],[false,'Nonaktifkan statistik']]){
   const b=d.createElement('button');b.type='button';b.textContent=label;
   b.disabled=enabled?(active()||browserOptOut()):preference?.choice==='deny'&&!storageFailed;
   b.addEventListener('click',()=>choose(enabled,status));row.append(b);
  }
  app.append(section);
 }
 function init(gate){
  if(started)return;started=true;
  try{
   eligible=analyticsEligible(config,gate,w.location);if(!eligible)return;preference=read({create:true});
   w.addEventListener('message',e=>{
    if(!frame||e.source!==frame.contentWindow||e.origin!=='null'||e.data?.kind!=='rn-analytics-ready'||ready||!canSend())return;
    ready=true;if(timer!==null){w.clearTimeout(timer);timer=null;}
    if(send({kind:'init',clientId:preference.clientId}))sendPage();
   });
   w.addEventListener('online',sync);
   w.addEventListener('offline',stop);
   w.addEventListener('storage',e=>{
    if(e.key!==PREF&&e.key!==null)return;
    const old=preference;storageFailed=false;
    // Another tab's removal of the preference must stop this session, not
    // regenerate an ID immediately.
    preference=read({create:false});
    if(old?.clientId!==preference?.clientId)stop();sync();refreshUI();
   });
   w.addEventListener('appinstalled',()=>{interaction('pwa_install');});
  }catch{eligible=false;stop();}
 }
 function showRoute(r,container){
  try{if(!eligible)return;routeName=r;app=container;current=analyticsModule(r);sync();refreshUI();}catch{stop();}
 }
 function interaction(event){
  try{if(!EVENTS.has(event)||!MODULES.has(current))return;if(event!=='pwa_install'&&current!=='calculator')return;send({kind:'interaction',event,module:current});}catch{/* telemetry never blocks workflow */}
 }
 return Object.freeze({init,showRoute,interaction});
}
