const $=selector=>document.querySelector(selector);
let client=null, selected=null, rows=[];
function toast(message){const el=$("#toast");el.textContent=message;el.classList.add("show");setTimeout(()=>el.classList.remove("show"),3200);}
function esc(value){return String(value??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
function parseJson(value,fallback){if(value===null||value===undefined||value==="")return fallback;if(typeof value==="object")return value;try{return JSON.parse(value);}catch{return fallback;}}
function formatDate(value){if(!value)return "—";const date=new Date(value);return Number.isNaN(date.getTime())?String(value):date.toLocaleString();}
function gateToken(){return sessionStorage.getItem("npc_admin_gate_token")||"";}
async function callAdmin(action,extra={}){
 const token=gateToken();
 if(!token){location.replace("./admin.html?expired=1");throw new Error("Admin access expired. Enter your access key again.");}
 const {data,error}=await client.functions.invoke("admin-google-sheets",{body:{action,gateToken:token,...extra}});
 if(error)throw new Error(error.message||"Could not contact the Google Sheets service.");
 if(data?.error==="ADMIN_GATE_EXPIRED"){sessionStorage.removeItem("npc_admin_gate_token");location.replace("./admin.html?expired=1");throw new Error("Admin access expired. Enter your access key again.");}
 if(!data?.ok)throw new Error(data?.error||"Google Sheets request failed.");
 return data;
}
function normaliseRow(row){
 const payload=parseJson(row.payload??row.official_payload_JSON??row.official_payload_json,{});
 const copy=parseJson(row.customer_copy??row.customer_copy_JSON??row.customer_copy_json,{});
 const warnings=parseJson(row.warnings??row.warnings_JSON??row.warnings_json,[]);
 return {...row,id:String(row.application_id??row.id??""),applicant_name:row.applicant_name||[payload.firstname,payload.middlename,payload.surname].filter(Boolean).join(" ")||"Unnamed applicant",submitted_at:row.submitted_at??row.created_at??"",status:row.status||"pending_review",payload,customer_copy:copy,warnings:Array.isArray(warnings)?warnings:[]};
}
function displayCopy(copy){
 const host=$("#customerDetail");host.innerHTML="";
 Object.entries(copy||{}).forEach(([title,items])=>{
  const group=document.createElement("div");group.className="preview-group";
  const heading=document.createElement("h3");heading.textContent=title;group.appendChild(heading);
  if(Array.isArray(items)){items.forEach(item=>{
   const pair=Array.isArray(item)?item:[item.label??item.key,item.value];
   const entry=document.createElement("div");entry.className="preview-item";
   entry.innerHTML=\`<span>\${esc(pair[0])}</span><strong>\${esc(pair[1]||"Not provided")}</strong>\`;
   group.appendChild(entry);
  });}else{const entry=document.createElement("div");entry.className="preview-item";entry.innerHTML=\`<span>Details</span><strong>\${esc(JSON.stringify(items))}</strong>\`;group.appendChild(entry);}
  host.appendChild(group);
 });
}
async function loadRows(){
 $("#countText").textContent="Loading applications…";
 try{
  const result=await callAdmin("list");
  rows=(result.applications||[]).map(normaliseRow).sort((a,b)=>new Date(b.submitted_at||0)-new Date(a.submitted_at||0));
  $("#countText").textContent=\`\${rows.length} application(s) · newest first · Google Sheets\`;
  const body=$("#applicationRows");body.innerHTML="";
  if(!rows.length){body.innerHTML='<tr><td colspan="5" class="empty-state">No applications received yet.</td></tr>';$("#detailPanel").classList.add("hidden");selected=null;return;}
  rows.forEach((row,index)=>{
   const tr=document.createElement("tr");
   tr.innerHTML=\`<td>\${esc(row.application_number||index+1)}</td><td><strong>\${esc(row.applicant_name)}</strong></td><td>\${esc(formatDate(row.submitted_at))}</td><td>\${esc(row.status)}</td><td>\${esc(row.id)}</td>\`;
   tr.addEventListener("click",()=>selectRow(row.id));body.appendChild(tr);
  });
  if(selected){const refreshed=rows.find(r=>r.id===selected.id);if(refreshed){selected=refreshed;refreshDetail();}else $("#detailPanel").classList.add("hidden");}
 }catch(error){$("#countText").textContent="Could not load applications.";$("#applicationRows").innerHTML=\`<tr><td colspan="5" class="empty-state">\${esc(error.message)}</td></tr>\`;toast(error.message);}
}
function refreshDetail(){
 if(!selected)return;
 $("#detailPanel").classList.remove("hidden");
 $("#detailTitle").textContent=selected.applicant_name;
 $("#detailMeta").textContent=\`Reference \${selected.id} · Submitted \${formatDate(selected.submitted_at)}\`;
 $("#statusSelect").value=selected.status;displayCopy(selected.customer_copy);
 const warnings=[...(selected.warnings||[])];
 $("#warningDetail").innerHTML=warnings.length?"<ul>"+warnings.map(w=>"<li>"+esc(w)+"</li>").join("")+"</ul>":"No warnings recorded.";
 $("#jsonView").textContent=JSON.stringify(selected.payload||{},null,4);
}
function selectRow(id){selected=rows.find(row=>row.id===id);if(!selected)return;refreshDetail();window.scrollTo({top:document.body.scrollHeight,behavior:"smooth"});}
$("#refreshBtn").addEventListener("click",loadRows);
$("#logoutBtn").addEventListener("click",()=>{sessionStorage.removeItem("npc_admin_gate_token");location.replace("./admin.html");});
$("#copyJsonBtn").addEventListener("click",async()=>{if(!selected)return;try{await navigator.clipboard.writeText(JSON.stringify(selected.payload||{},null,4));toast("JSON copied");}catch{toast("Clipboard access was blocked by the browser.");}});
$("#downloadJsonBtn").addEventListener("click",()=>{if(!selected)return;const blob=new Blob([JSON.stringify(selected.payload||{},null,4)],{type:"application/json"});const url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download=\`adult-attestation-\${selected.application_number||selected.id}.json\`;a.click();URL.revokeObjectURL(url);});
$("#saveStatusBtn").addEventListener("click",async()=>{if(!selected)return;const status=$("#statusSelect").value;try{await callAdmin("update_status",{applicationId:selected.id,status});selected.status=status;toast("Status updated");await loadRows();}catch(error){toast(error.message);}});
(function init(){
 if(!window.APP_CONFIG||!window.supabase?.createClient){toast("The admin service is not configured.");return;}
 if(!gateToken()){location.replace("./admin.html?expired=1");return;}
 client=window.supabase.createClient(APP_CONFIG.SUPABASE_URL,APP_CONFIG.SUPABASE_ANON_KEY);
 loadRows();
})();