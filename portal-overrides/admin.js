const $=s=>document.querySelector(s);
let client=null, selected=null, rows=[];
function toast(message){const el=$("#toast");el.textContent=message;el.classList.add("show");setTimeout(()=>el.classList.remove("show"),3200);}
function ready(){return window.APP_CONFIG&&/^https:\/\/.+\.supabase\.co$/.test(APP_CONFIG.SUPABASE_URL)&&APP_CONFIG.SUPABASE_ANON_KEY&&!APP_CONFIG.SUPABASE_ANON_KEY.includes("YOUR_");}
function esc(value){return String(value??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
function parseJson(value,fallback){if(value===null||value===undefined||value==="")return fallback;if(typeof value==="object")return value;try{return JSON.parse(value);}catch{return fallback;}}
function formatDate(value){if(!value)return "—";const date=new Date(value);return Number.isNaN(date.getTime())?String(value):date.toLocaleString();}
function normaliseRow(row){
 const payload=parseJson(row.payload??row.official_payload_JSON??row.official_payload_json,{});
 const copy=parseJson(row.customer_copy??row.customer_copy_JSON??row.customer_copy_json,{});
 const warnings=parseJson(row.warnings??row.warnings_JSON??row.warnings_json,[]);
 return {...row,id:String(row.application_id??row.id??""),applicant_name:row.applicant_name||[payload.firstname,payload.middlename,payload.surname].filter(Boolean).join(" ")||"Unnamed applicant",submitted_at:row.submitted_at??row.created_at??"",status:row.status||"pending_review",payload,customer_copy:copy,warnings:Array.isArray(warnings)?warnings:[]};
}
async function callAdmin(action,extra={}){
 const {data:sessionData}=await client.auth.getSession();
 const session=sessionData?.session;
 if(!session?.access_token)throw new Error("Your admin session has expired. Sign in again.");
 const {data,error}=await client.functions.invoke("admin-google-sheets",{body:{action,...extra}});
 if(error)throw new Error(error.message||"Could not contact the Google Sheets service.");
 if(!data?.ok)throw new Error(data?.error||"Google Sheets request failed.");
 return data;
}
function displayCopy(copy){
 const host=$("#customerDetail");host.innerHTML="";
 Object.entries(copy||{}).forEach(([title,items])=>{
  const group=document.createElement("div");group.className="preview-group";
  const heading=document.createElement("h3");heading.textContent=title;group.appendChild(heading);
  if(Array.isArray(items)){items.forEach(item=>{
   const pair=Array.isArray(item)?item:[item.label??item.key,item.value];
   const row=document.createElement("div");row.className="preview-item";
   row.innerHTML=\`<span>\${esc(pair[0])}</span><strong>\${esc(pair[1]||"Not provided")}</strong>\`;
   group.appendChild(row);
  });}
  else{const row=document.createElement("div");row.className="preview-item";row.innerHTML=\`<span>Details</span><strong>\${esc(JSON.stringify(items))}</strong>\`;group.appendChild(row);}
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
 if(selected.payload?.face==null)warnings.push("Face reference is null. Complete the authorised face-capture step before official submission.");
 if(selected.payload?.payment_reference==null)warnings.push("Payment reference is null. Add the correct payment reference before official submission.");
 $("#warningDetail").innerHTML=warnings.length?"<ul>"+warnings.map(w=>"<li>"+esc(w)+"</li>").join("")+"</ul>":"No warnings recorded.";
 $("#jsonView").textContent=JSON.stringify(selected.payload||{},null,4);
}
function selectRow(id){selected=rows.find(row=>row.id===id);if(!selected)return;refreshDetail();window.scrollTo({top:document.body.scrollHeight,behavior:"smooth"});}
async function showDashboard(){
 const {data,error}=await client.auth.getUser();if(error||!data.user)return;
 if(String(data.user.email||"").toLowerCase()!==String(APP_CONFIG.ADMIN_EMAIL||"").toLowerCase()){await client.auth.signOut();toast("This account is not authorised as the configured administrator.");return;}
 $("#loginPanel").classList.add("hidden");$("#dashboard").classList.remove("hidden");await loadRows();
}
$("#loginForm").addEventListener("submit",async event=>{
 event.preventDefault();const form=new FormData(event.currentTarget);
 const {data,error}=await client.auth.signInWithPassword({email:form.get("email"),password:form.get("password")});
 if(error){toast(error.message);return;}
 if(String(data.user?.email||"").toLowerCase()!==String(APP_CONFIG.ADMIN_EMAIL||"").toLowerCase()){await client.auth.signOut();toast("This account is not authorised as the configured administrator.");return;}
 await showDashboard();
});
$("#refreshBtn").addEventListener("click",loadRows);
$("#logoutBtn").addEventListener("click",async()=>{await client.auth.signOut();selected=null;rows=[];$("#dashboard").classList.add("hidden");$("#loginPanel").classList.remove("hidden");$("#detailPanel").classList.add("hidden");});
$("#copyJsonBtn").addEventListener("click",async()=>{if(!selected)return;try{await navigator.clipboard.writeText(JSON.stringify(selected.payload||{},null,4));toast("JSON copied");}catch{toast("Clipboard access was blocked by the browser.");}});
$("#downloadJsonBtn").addEventListener("click",()=>{if(!selected)return;const blob=new Blob([JSON.stringify(selected.payload||{},null,4)],{type:"application/json"});const url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download=\`adult-attestation-\${selected.application_number||selected.id}.json\`;a.click();URL.revokeObjectURL(url);});
$("#saveStatusBtn").addEventListener("click",async()=>{if(!selected)return;const status=$("#statusSelect").value;try{await callAdmin("update_status",{applicationId:selected.id,status});selected.status=status;toast("Status updated");await loadRows();}catch(error){toast(error.message);}});
(function init(){if(!ready()||!window.supabase?.createClient){toast("The admin service is not configured.");return;}client=window.supabase.createClient(APP_CONFIG.SUPABASE_URL,APP_CONFIG.SUPABASE_ANON_KEY);client.auth.getSession().then(({data})=>{if(data.session)showDashboard();});})();