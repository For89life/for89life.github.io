// QR дотор холбоос, дүн, захиалгын код орохгүй.
function renderAccount(container, payment, download) {
  container.replaceChildren();
  if (!payment) return;
  const {bank, owner, account} = payment;
  if (!/^(?:\d{6,34}|MN\d{18})$/.test(account)) return;
  const info = document.createElement('p');
  info.textContent = [bank, owner].filter(Boolean).join(' · ');
  const number = document.createElement('strong');
  number.textContent = account;
  container.append(info, number);
  if (typeof qrcode !== 'function') return;

  const code = qrcode(0, 'M');
  code.addData(account);
  code.make();
  const size = code.getModuleCount();
  const canvas = document.createElement('canvas');
  const unit = 16;
  canvas.width = canvas.height = (size + 8) * unit;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#000';
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (code.isDark(y, x)) ctx.fillRect((x+4)*unit, (y+4)*unit, unit, unit);
    }
  }
  const img = new Image();
  img.alt = 'Дансны дугаарын QR';
  img.src = canvas.toDataURL('image/png');
  container.append(img);
  if (download) {
    const link = document.createElement('a');
    link.href = img.src;
    link.download = 'gerelt-qr.png';
    link.textContent = 'QR зураг татах (PNG)';
    container.append(link);
  }
}
