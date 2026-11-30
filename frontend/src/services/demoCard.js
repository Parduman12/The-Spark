// Draws clearly fake sample images so demos never need a real document.
// The cards follow the PAN layout but are labelled "SAMPLE PAN CARD · NOT A REAL DOCUMENT"
// and carry no government emblem or branding.

function drawCard(ctx, { name, dob, pan, tamper }) {
  const W = 1000;
  const H = 630;
  ctx.fillStyle = '#E4ECF4';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#0F2A47';
  ctx.fillRect(0, 0, W, 96);
  ctx.fillStyle = '#D2A85E';
  ctx.fillRect(0, 96, W, 6);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 36px Arial';
  ctx.fillText('SAMPLE PAN CARD', 40, 50);
  ctx.font = '22px Arial';
  ctx.fillText('PERMANENT ACCOUNT NUMBER · NOT A REAL DOCUMENT · FOR TESTING ONLY', 40, 82);

  ctx.fillStyle = '#9AA9B8';
  ctx.fillRect(48, 150, 210, 260);
  ctx.fillStyle = '#7E8EA0';
  ctx.beginPath();
  ctx.arc(153, 240, 52, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(83, 310, 140, 100);

  ctx.fillStyle = '#475569';
  ctx.font = '22px Arial';
  ctx.fillText('NAME', 300, 168);
  ctx.fillText('DATE OF BIRTH', 300, 268);
  ctx.fillText('PERMANENT ACCOUNT NUMBER', 300, 368);
  ctx.fillStyle = '#0D1B2A';
  ctx.font = 'bold 38px Arial';
  ctx.fillText(name.toUpperCase(), 300, 212);
  ctx.font = tamper ? 'bold 44px Georgia' : 'bold 38px Arial';
  ctx.fillText(dob, 300, 312);
  ctx.font = 'bold 38px Courier New';
  ctx.fillText(pan, 300, 412);

  ctx.strokeStyle = '#0D1B2A';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(620, 540);
  ctx.bezierCurveTo(660, 480, 700, 590, 740, 520);
  ctx.bezierCurveTo(770, 480, 800, 580, 860, 530);
  ctx.stroke();
  ctx.fillStyle = '#5F6B7D';
  ctx.font = '18px Arial';
  ctx.fillText('Signature', 700, 590);
  for (let i = 0; i < 30; i++) ctx.fillRect(48 + i * 11, 470, (i % 3) + 2, 90);
}

/** Something that is clearly not an ID card: a simple landscape scene. */
function drawNotPan(ctx) {
  const sky = ctx.createLinearGradient(0, 0, 0, 400);
  sky.addColorStop(0, '#7FB3E0');
  sky.addColorStop(1, '#DCEBF7');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 1000, 630);
  ctx.fillStyle = '#F6C445';
  ctx.beginPath();
  ctx.arc(800, 130, 70, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#5E8C4A';
  ctx.beginPath();
  ctx.moveTo(0, 470);
  ctx.quadraticCurveTo(250, 300, 520, 450);
  ctx.quadraticCurveTo(760, 330, 1000, 440);
  ctx.lineTo(1000, 630);
  ctx.lineTo(0, 630);
  ctx.fill();
  ctx.fillStyle = '#3F6B33';
  for (let i = 0; i < 12; i++) {
    const x = 60 + i * 80;
    ctx.fillRect(x, 470, 10, 50);
    ctx.beginPath();
    ctx.arc(x + 5, 455, 28, 0, Math.PI * 2);
    ctx.fill();
  }
}

const toDisplayDate = (iso) => {
  if (!iso) return '01/01/2000';
  const [y, m, d] = iso.split('-');
  return `${d}/${m}/${y}`;
};

/** kind: 'clear' | 'blurry' | 'unreadable' | 'tampered' | 'notpan' */
export function makeDemoCard(kind, form = {}) {
  const src = document.createElement('canvas');
  src.width = 1000;
  src.height = 630;
  const sctx = src.getContext('2d');
  if (kind === 'notpan') drawNotPan(sctx);
  else drawCard(sctx, { name: form.name || 'Aarav Sharma', dob: toDisplayDate(form.dob), pan: form.pan || 'ABCDE1234F', tamper: kind === 'tampered' });

  const out = document.createElement('canvas');
  out.width = 1000;
  out.height = 630;
  const ctx = out.getContext('2d');
  const blur = { clear: 0, tampered: 0, notpan: 0, blurry: 2, unreadable: 7 }[kind] ?? 0;
  if (blur) ctx.filter = `blur(${blur}px)`;
  ctx.drawImage(src, 0, 0);
  return { image: out.toDataURL('image/jpeg', 0.9), fileName: `demo-${kind}.jpg` };
}
