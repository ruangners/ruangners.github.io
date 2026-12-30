// Production release only. This static compatibility gate is not authentication.
// analyticsMode: background = opt-out measurement only after the operator confirms an appropriate legal basis and notice; consent = explicit opt-in through Settings; off = disabled.
export const APP_CONFIG=Object.freeze({"version":"V2","environment":"PRODUCTION","basePath":"/","cacheRevision":"013-b18-prod-ga4-r2","releaseAuthorized":true,"analyticsMode":"background"});
export function isProductionAuthorized(gate,config=APP_CONFIG){
 const a=gate?.releaseApproval;
 return config?.environment==='PRODUCTION'&&config.version==='V2'&&config.basePath==='/'&&config.releaseAuthorized===true&&gate?.approved===true&&gate.activationAllowed===true&&gate.productionAllowed===true&&gate.qaOnly===false&&gate.clipboardBlocked===false&&a?.baseline==='013-b18'&&a.confirmedOn==='2026-12-26'&&a.clinical===true&&a.distribution===true&&a.source==='Konfirmasi pemilik proyek';
}
export function canCopy(config,gate){
 if(config?.environment==='PRODUCTION')return isProductionAuthorized(gate,config);
 return !!gate&&['QA','STAGING'].includes(config?.environment)&&gate.approved===false&&gate.productionAllowed===false&&gate.activationAllowed===false&&gate.qaOnly===true&&gate.clipboardBlocked===false;
}
export function releasePresentation(config=APP_CONFIG,gate){
 if(config.environment==='PRODUCTION'&&isProductionAuthorized(gate,config))return {label:'V2',notice:''};
 const env=['QA','STAGING','PRODUCTION'].includes(config?.environment)?config.environment:'INVALID';
 return {label:(config?.version||'Ruang Ners')+' · '+(env==='PRODUCTION'?'PRODUKSI TERKUNCI':env),notice:env==='PRODUCTION'?'Konfigurasi rilis tidak valid. Dokumentasi dan salin tidak tersedia.':'Data fiktif saja. '+(canCopy(config,gate)?'Salin data uji tersedia.':'Salin terkunci.')};
}
// Old Portal Keperawatan PWA launch and bookmarks, without changing current V2 routes.
export function compatibleRoute(raw){
 const r=String(raw||'home');
 if(!r.startsWith('/'))return r;
 const legacy=r.slice(1);
 if(['home','favorites','settings'].includes(legacy))return legacy;
 if(legacy==='library'||legacy==='search')return 'accreditation';
 if(legacy==='recent')return 'home';
 if(/^(group|topic)\/[a-zA-Z0-9_-]+$/.test(legacy))return 'accreditation/'+legacy;
 return 'home';
}
