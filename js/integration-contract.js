(function(root){"use strict";
const MODULE_INFO=Object.freeze({
 id:"arunika-business-hub",
 name:"ARUNIKA Business Hub",
 version:"1.3.0",
 contractVersion:"1.0.0",
 capabilities:Object.freeze(["arunika:dashboard:read","arunika:opportunities:read","arunika:reports:read","arunika:decision:submit","arunika:module:shutdown"]),
 standaloneSupported:true,
 hostAuthenticationRequired:true
});
function copy(value){return JSON.parse(JSON.stringify(value))}
function createModule(dependencies){
 const deps=dependencies||{};
 if(typeof deps.getState!=="function"||typeof deps.getSafeMode!=="function"||typeof deps.save!=="function"||!deps.businessLogic)throw Error("Dependensi modul ARUNIKA tidak lengkap");
 let hostContext=null,initialized=false;
 async function authorize(permission,resource){
  if(!initialized||!hostContext)return {ok:false,code:"NOT_INITIALIZED",message:"Modul belum diinisialisasi oleh host."};
  try{
   const allowed=await hostContext.authorize(permission,resource||null);
   return allowed===true?{ok:true}:{ok:false,code:"FORBIDDEN",message:"Host tidak memberikan izin untuk tindakan ini."};
  }catch(error){return {ok:false,code:"AUTHORIZATION_UNAVAILABLE",message:"Verifikasi izin host gagal."}}
 }
 function getModuleInfo(){return copy(MODULE_INFO)}
 async function initialize(context){
  if(initialized)return {ok:false,code:"ALREADY_INITIALIZED",message:"Modul sudah aktif."};
  if(!context||typeof context!=="object"||typeof context.hostId!=="string"||!context.hostId.trim()||typeof context.hostVersion!=="string"||!context.hostVersion.trim()||!Array.isArray(context.supportedContractVersions)||typeof context.authorize!=="function")return {ok:false,code:"INVALID_HOST_CONTEXT",message:"Host wajib memberikan hostId, hostVersion, supportedContractVersions, dan fungsi authorize."};
  if(!context.supportedContractVersions.includes(MODULE_INFO.contractVersion))return {ok:false,code:"INCOMPATIBLE_HOST",message:"Host belum menyatakan dukungan untuk kontrak ARUNIKA "+MODULE_INFO.contractVersion+"."};
  hostContext={hostId:context.hostId,hostVersion:context.hostVersion,supportedContractVersions:context.supportedContractVersions.slice(),authorize:context.authorize};
  try{
   if(await hostContext.authorize("arunika:initialize",null)!==true){hostContext=null;return {ok:false,code:"FORBIDDEN",message:"Host tidak mengizinkan inisialisasi ARUNIKA."}}
  }catch(error){hostContext=null;return {ok:false,code:"AUTHORIZATION_UNAVAILABLE",message:"Verifikasi inisialisasi host gagal."}}
  initialized=true;
  return {ok:true,data:{moduleId:MODULE_INFO.id,contractVersion:MODULE_INFO.contractVersion,hostId:hostContext.hostId}};
 }
 async function getDashboard(){
  const permission=await authorize("arunika:dashboard:read");if(!permission.ok)return permission;
  const state=deps.getState(),opps=Array.isArray(state.opps)?state.opps:[];
  const statuses=["Menunggu keputusan","Disetujui","Ditunda","Perlu revisi"];
  return {ok:true,data:{totalOpportunities:opps.length,byStatus:Object.fromEntries(statuses.map(status=>[status,opps.filter(o=>o.status===status).length])),estimatedRevenue:opps.reduce((sum,o)=>sum+(Number(o.revenue)||0),0),estimatedCost:opps.reduce((sum,o)=>sum+(Number(o.cost)||0),0)}};
 }
 async function getOpportunities(){
  const permission=await authorize("arunika:opportunities:read");if(!permission.ok)return permission;
  const state=deps.getState();
  return {ok:true,data:copy(Array.isArray(state.opps)?state.opps:[])};
 }
 async function getReports(){
  const permission=await authorize("arunika:reports:read");if(!permission.ok)return permission;
  const state=deps.getState(),opps=Array.isArray(state.opps)?state.opps:[];
  return {ok:true,data:{domains:deps.businessLogic.getCrossDomainMetrics(deps.domains||[],opps),realization:deps.businessLogic.getRealizationMetrics(opps)}};
 }
 async function submitDecision(input){
  const request=input&&typeof input==="object"?input:{},id=String(request.opportunityId||""),action=String(request.action||""),note=String(request.note||"");
  if(!/^[a-zA-Z0-9_-]{1,80}$/.test(id)||!["approve","defer","revise"].includes(action))return {ok:false,code:"INVALID_REQUEST",message:"ID peluang atau jenis keputusan tidak valid."};
  const permission=await authorize("arunika:decision:submit",{opportunityId:id,action});if(!permission.ok)return permission;
  if(deps.getSafeMode())return {ok:false,code:"SAFE_MODE",message:"Perubahan dinonaktifkan saat ARUNIKA berada dalam Safe Mode."};
  const state=deps.getState(),at=new Date().toISOString();
  if(!deps.businessLogic.applyFounderDecision(state,id,action,note,at))return {ok:false,code:"DECISION_REJECTED",message:"Keputusan tidak sesuai status peluang atau validasi bisnis."};
  let saved=false;
  try{saved=deps.save()===true}catch(error){saved=false}
  if(!saved)return {ok:false,code:"SAVE_FAILED",message:"Keputusan tidak dapat disimpan. Periksa status penyimpanan ARUNIKA."};
  const opportunity=state.opps.find(item=>item.id===id);
  return {ok:true,data:{opportunityId:id,status:opportunity?opportunity.status:null},saved:true};
 }
 async function shutdown(){
  const permission=await authorize("arunika:module:shutdown");if(!permission.ok)return permission;
  initialized=false;hostContext=null;
  return {ok:true,data:{moduleId:MODULE_INFO.id,state:"shutdown"}};
 }
 return Object.freeze({getModuleInfo,initialize,getDashboard,getOpportunities,getReports,submitDecision,shutdown});
}
root.ArunikaIntegrationContract={createModule,getModuleInfo:()=>copy(MODULE_INFO)};
})(globalThis);
