const {chromium}=require('playwright');const fs=require('fs');const path=require('path');
const O=process.argv[2];const sets=['ios/iphone-6.9in_1320x2868','ios/ipad-13in_2064x2752','android/phone_1080x1920','android/tablet-10in_1440x2560'];
let h='<body style="margin:0;background:#0e0c30;font:600 28px sans-serif;color:#e2bf6b;padding:30px">';
for(const s of sets){h+=`<div style="margin:20px 0 10px">${s}</div><div style="display:flex;gap:14px;align-items:flex-start">`;
 for(const f of fs.readdirSync(path.join(O,s)).sort())h+=`<img src="file://${path.join(O,s,f)}" style="height:520px;border-radius:12px">`;h+='</div>';}
h+=`<div style="margin:20px 0 10px">android/feature-graphic · app-icon</div><div style="display:flex;gap:14px"><img src="file://${O}/android/feature-graphic_1024x500/feature-graphic.png" style="height:300px"><img src="file://${O}/android/app-icon_512x512/app-icon.png" style="height:300px;border-radius:60px"></div>`;
(async()=>{const b=await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });const p=await b.newPage({viewport:{width:2700,height:800}});const t=require('os').tmpdir()+'/_ov.html';fs.writeFileSync(t,h);await p.goto('file://'+t);await p.waitForTimeout(800);await p.screenshot({path:O+'/preview-all.png',fullPage:true});await b.close();})();
