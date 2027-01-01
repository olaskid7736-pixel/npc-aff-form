from pathlib import Path
root=Path("extracted/adult-attestation-portal")
htmlp=root/"index.html"
jsp=root/"app.js"
html=htmlp.read_text(encoding="utf-8")
old="""<label><span class="field-label">Identity document <em>*</em></span><select name="identity_kind" id="identityKind" required><option value="none" selected>No passport / other ID supplied</option><option value="passport">Nigerian passport</option><option value="other">Other ID</option></select></label>
          <label id="passportWrap" class="hidden"><span class="field-label">Nigerian passport number <em>*</em></span><input name="passport_number" maxlength="40" autocomplete="off"></label>
          <label id="otherIdWrap" class="hidden"><span class="field-label">Other ID number <em>*</em></span><input name="other_id_number" maxlength="60" autocomplete="off" placeholder="Enter the number shown on the ID"><small>Enter the exact number on the other identity document.</small></label>"""
new="""<label><span class="field-label">Identity document <em>*</em></span><select name="identity_kind" id="identityKind" required><option value="2">Nigerian Passport</option><option value="3">Other Passport</option><option value="5">Other National Identity Card</option><option value="6" selected>No ID</option><option value="6-reference">Any Identity Reference</option></select></label>
          <label id="passportWrap" class="hidden"><span class="field-label">Nigerian passport number <em>*</em></span><input name="passport_number" maxlength="40" autocomplete="off"></label>
          <label id="otherPassportWrap" class="hidden"><span class="field-label">Other passport number <em>*</em></span><input name="other_passport_number" maxlength="40" autocomplete="off"></label>
          <label id="otherIdWrap" class="hidden"><span class="field-label">Other national identity card number <em>*</em></span><input name="other_id_number" maxlength="60" autocomplete="off" placeholder="Enter the number shown on the ID"></label>
          <label id="identityReferenceWrap"><span class="field-label">Identity reference</span><input name="identity_reference_number" maxlength="60" autocomplete="off" placeholder="Enter a reference, if available"><small>Leave blank to generate a reference from the applicant's initials and birth year.</small></label>"""
if old not in html: raise SystemExit("Identity form markup did not match; stopped safely.")
html=html.replace(old,new,1)
html=html.replace('<small>Search above and choose an occupation from the official list. The matching registration ID is assigned automatically.</small>','',1)
import re
html=re.sub(r'<small>[^<]*placeholder email is generated[^<]*</small>', '', html, flags=re.I)
htmlp.write_text(html,encoding="utf-8")
js=jsp.read_text(encoding="utf-8")
js=js.replace("occupation_id: '', identity_kind: 'none', religion: ''","occupation_id: '', identity_kind: '6', religion: ''",1)
a=js.index("function updateIdentityUi() {")
b=js.index("\nfunction latestEligibleBirthDate()",a)
js=js[:a]+"""function updateIdentityUi() {
  const kind = String(form.elements.identity_kind.value || '6');
  const wraps = { '2': '#passportWrap', '3': '#otherPassportWrap', '5': '#otherIdWrap', '6-reference': '#identityReferenceWrap' };
  Object.entries(wraps).forEach(([type, selector]) => {
    const wrap = $(selector);
    if (wrap) wrap.classList.toggle('hidden', kind !== type);
  });
  const fields = { '2': 'passport_number', '3': 'other_passport_number', '5': 'other_id_number', '6': 'identity_reference_number' };
  Object.entries(fields).forEach(([type, name]) => {
    const field = form.elements[name];
    if (!field) return;
    field.required = (type !== '6' && kind === type) || (type === '6' && kind === '6-reference');
    if (kind !== type) field.value = '';
  });
}
function getIdentityPayload(data) {
  const rawType = String(data.identity_kind || '6');
  const type = rawType.startsWith('6') ? 6 : Number(rawType);
  const year = String(data.date_of_birth || '').slice(0, 4);
  const generated = String(data.surname || '').trim().charAt(0).toUpperCase() +
    String(data.firstname || '').trim().charAt(0).toUpperCase() + year;
  const values = { 2: data.passport_number, 3: data.other_passport_number, 5: data.other_id_number, 6: rawType === '6-reference' ? data.identity_reference_number : generated };
  if (![2,3,5,6].includes(type)) throw new Error('Choose a valid identity document type.');
  return { id_type: type, id_number: String(values[type] || '').trim() };
}""" + js[b:]
oldcopy="""      ['Identity document', data.identity_kind === 'passport' ? 'Nigerian passport' : data.identity_kind === 'other' ? 'Other ID' : 'No passport / other ID supplied'],
      ['Identity document number', data.identity_kind === 'passport' ? data.passport_number : data.identity_kind === 'other' ? data.other_id_number : 'Not provided']"""
newcopy="""      ['Identity document', ({'2':'Nigerian Passport','3':'Other Passport','5':'Other National Identity Card','6':'No ID','6-reference':'Any Identity Reference'})[String(data.identity_kind || '6')]],
      ['Identity document number', getIdentityPayload(data).id_number || 'Generated automatically'],
      ['Identity document type ID', getIdentityPayload(data).id_type]"""
if oldcopy not in js: raise SystemExit("Customer preview mapping did not match; stopped safely.")
js=js.replace(oldcopy,newcopy,1)
oldval="""  if (data.identity_kind === 'passport' && !data.passport_number) {
    showToast('Enter the Nigerian passport number.');
    form.elements.passport_number.focus();
    return;
  }
  if (data.identity_kind === 'other' && !data.other_id_number) {
    showToast('Enter the other ID number.');
    form.elements.other_id_number.focus();
    return;
  }"""
newval="""  const identity = getIdentityPayload(data);
  if ((identity.id_type !== 6 || String(data.identity_kind) === '6-reference') && !identity.id_number) {
    const fieldName = ({2:'passport_number',3:'other_passport_number',5:'other_id_number'})[identity.id_type];
    showToast('Enter the selected identity document number.');
    form.elements[fieldName].focus();
    return;
  }"""
if oldval not in js: raise SystemExit("Identity validation did not match; stopped safely.")
js=js.replace(oldval,newval,1)
jsp.write_text(js,encoding="utf-8")
print("Identity form, preview, generated reference, and occupation helper text updated.")
