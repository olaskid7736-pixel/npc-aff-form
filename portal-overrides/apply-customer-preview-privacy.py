from pathlib import Path
p=Path("extracted/adult-attestation-portal/app.js")
s=p.read_text(encoding="utf-8")

old = """      ['Identity document', ({'2':'Nigerian Passport','3':'Other Passport','5':'Other National Identity Card','6':'No ID','6-reference':'Any Identity Reference'})[String(data.identity_kind || '6')]],
      ['Identity document number', getIdentityPayload(data).id_number || 'Generated automatically']"""
new = """      ['Identity document', ({'2':'Nigerian Passport','3':'Other Passport','5':'Other National Identity Card','6':'No ID','6-reference':'Any Identity Reference'})[String(data.identity_kind || '6')]],
      ...(String(data.identity_kind || '6') === '6' ? [] : [['Identity document number', getIdentityPayload(data).id_number || 'Not provided']])"""
if old not in s:
    raise SystemExit("Could not find the identity preview rows. No changes made.")
s=s.replace(old,new,1)

old = """  const warnings = getWarnings(data);
  const warningBox = $('#reviewWarnings');
  if (warnings.length) {
    warningBox.innerHTML = '<strong>Items to note</strong><ul>' + warnings.map(item => `<li>${escapeHtml(item)}</li>`).join('') + '</ul>';
    warningBox.classList.remove('hidden');
  } else {
    warningBox.innerHTML = '';
    warningBox.classList.add('hidden');
  }"""
new = """  // Customer-facing preview omits internal review notes. Warnings are still
  // included in the submission record for administrator review.
  const warningBox = $('#reviewWarnings');
  warningBox.innerHTML = '';
  warningBox.classList.add('hidden');"""
if old not in s:
    raise SystemExit("Could not find the preview warning block. No changes made.")
s=s.replace(old,new,1)
p.write_text(s,encoding="utf-8")
print("Customer preview now hides administrator review notes and omits the generated identity number when No ID is selected.")
