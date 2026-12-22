const legacyAccount = {bank:'TDB', owner:'Амарболд', account:'220004000453202866'};

function showReceipt(order) {
  document.getElementById('orderFields').hidden = true;
  const receipt = document.getElementById('receipt');
  receipt.hidden = false;
  document.getElementById('orderCode').textContent = order.id ? 'Захиалгын код · ' + order.id : '';
  receipt.parentElement.scrollTop = 0;
  receipt.querySelector('h3').focus();
}

const bankForm = document.getElementById('bankForm');
const bankNote = document.getElementById('bankNote');
const removeBank = document.getElementById('removeBank');

function readBank() {
  return {
    bank: bankForm.elements.bankName.value.trim(),
    owner: bankForm.elements.bankOwner.value.trim(),
    account: bankForm.elements.bankAccount.value.replace(/\s/g, '').toUpperCase()
  };
}

function loadBank(value) {
  bankForm.elements.bankName.value = value?.bank || '';
  bankForm.elements.bankOwner.value = value?.owner || '';
  bankForm.elements.bankAccount.value = value?.account || '';
  bankNote.textContent = '';
  removeBank.hidden = !value;
  renderAccount(document.getElementById('previewQR'), value, true);
}

bankForm.oninput = () => {
  bankNote.textContent = '';
  renderAccount(document.getElementById('previewQR'), readBank(), true);
};
bankForm.onsubmit = event => {
  event.preventDefault();
  saveBank(readBank());
};
removeBank.onclick = () => {
  if (confirm('Дансны мэдээллийг арилгаж, QR харуулахыг зогсоох уу?')) saveBank({clear:true});
};

async function saveBank(value) {
  const pass = adminPass();
  for (const field of bankForm.elements) field.disabled = true;
  bankNote.textContent = 'Хадгалж байна…';
  const result = await adminApi('payment', value);
  for (const field of bankForm.elements) field.disabled = false;
  if (!pass || pass !== adminPass()) return;
  if (!result.ok) {
    bankNote.textContent = result.err || 'Хадгалж чадсангүй.';
    return;
  }
  loadBank(result.payment);
  bankNote.textContent = result.payment ? 'Хадгаллаа. QR зургийг эндээс татаж болно.' : 'Дансны мэдээллийг арилгалаа.';
}
