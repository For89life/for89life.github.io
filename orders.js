const legacyAccount = {bank:'TDB', owner:'Амарболд', account:'220004000453202866'};

function showReceipt(order) {
  document.getElementById('orderFields').hidden = true;
  const receipt = document.getElementById('receipt');
  receipt.hidden = false;
  document.getElementById('transferMemo').textContent = order.id
    ? 'Гүйлгээний утгад захиалгын кодоо бичээрэй.'
    : 'Гүйлгээний утгад захиалга өгсөн нэрээ бичээрэй.';
  document.getElementById('orderCode').textContent = order.id ? 'Захиалгын код · ' + order.id : '';
  document.getElementById('transfer').hidden = !order.payment;
  document.querySelector('#transfer button').textContent = 'Дансны дугаар хуулах';
  renderAccount(document.getElementById('customerQR'), order.payment);
  receipt.parentElement.scrollTop = 0;
  receipt.querySelector('h3').focus();
}

async function copyAccount(button) {
  const number = document.querySelector('#customerQR strong');
  try {
    await navigator.clipboard.writeText(number.textContent);
    button.textContent = 'Дугаарыг хууллаа';
  } catch {
    window.getSelection().selectAllChildren(number);
    button.textContent = 'Сонгосон дугаарыг хуулна уу';
  }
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
  bankNote.textContent = result.payment ? 'Хадгаллаа. Захиалга бүртгэгдсэний дараа QR харагдана.' : 'Дансны мэдээллийг арилгалаа.';
}
