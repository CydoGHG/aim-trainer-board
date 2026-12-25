// Inline the small stylesheet so each leaderboard takes one Worker request.
export const styles = `
:root{color-scheme:dark;--bg:#0b1115;--surface:#121b20;--border:#243037;--muted:#9dafb7;--faint:#8b9ca5;--ink:#f3f7f8;--accent:#56dcba;
font:15px/1.5 "Segoe UI Variable Text","Segoe UI",system-ui,sans-serif;background:var(--bg);color:var(--ink)}
*{box-sizing:border-box}
body,h1,h2,h3,p{margin:0}
[hidden]{display:none!important}
a,button,summary,input{font:inherit;color:inherit}
a{text-decoration:none}
button,summary,a{cursor:pointer;touch-action:manipulation}
button{background:none;border:none;padding:0}
button:focus-visible,a:focus-visible,input:focus-visible,summary:focus-visible{outline:2px solid var(--accent);outline-offset:3px}
svg{display:block;flex-shrink:0}
.wrap{width:min(1120px,92%);margin:auto}
.row,.tabs,.tabs a,.subtle,.button,.brand,.square,label,summary,footer,.choices a{display:flex;align-items:center}
.row{gap:10px}
.skip{position:absolute;left:8px;top:-80px;background:var(--accent);padding:10px;color:var(--bg);z-index:2}
.skip:focus{top:8px}
header{border-bottom:1px solid var(--border);background:#0d1418}
header .wrap{height:74px}
.brand{font-size:20px;letter-spacing:-.65px;font-weight:680;gap:10px;margin-right:auto}
.brand svg,.subtle:hover,.choices [aria-current],.tabs [aria-current],.eyebrow,.trophy,#notice,dialog p a{color:var(--accent)}
.button,.subtle,.square{font-weight:600;justify-content:center;gap:9px;font-size:14px;min-height:40px;padding:0 16px;border-radius:9px}
.button{background:var(--accent);color:#08241c}
.button:hover{background:#83efd3}
.subtle{color:#c3d0d5}
.square{color:#b4c3ca;border:1px solid #2d3c44;padding:0;min-width:40px}
.square:hover,.choices a:hover{background:#202d33;color:var(--ink)}
.hero{padding:42px 0 34px;position:relative;overflow:hidden}
.hero h1,.hero p{position:relative}
h1{font-size:clamp(2.5rem,5vw,3.55rem);line-height:1.15;letter-spacing:-.048em;font-weight:690}
.hero p{color:var(--muted);font-size:16px;margin-top:8px}
.range{position:absolute;right:0;top:50%;transform:translateY(-50%);width:53%;mask-image:linear-gradient(90deg,transparent,#000 20%,#000 85%,transparent)}
.tabs{gap:30px;border-bottom:1px solid var(--border);margin-bottom:24px}
.tabs a{height:52px;color:var(--muted);font-weight:600;gap:8px;position:relative}
.tabs a:hover{color:var(--ink)}
.tabs [aria-current]::after{content:"";position:absolute;bottom:-1px;left:0;right:0;border-radius:2px;background:var(--accent);height:3px}
.content{display:grid;grid-template-columns:265px minmax(0,1fr);align-items:start;gap:24px;padding-bottom:48px}
.board,.picker,dialog{background:var(--surface);border:1px solid var(--border);border-radius:16px}
.picker{position:sticky;top:20px;overflow:hidden;--list:clamp(385px,calc(100dvh - 400px),605px)}
summary{list-style:none;padding:12px 16px;justify-content:space-between;font-weight:600}
summary::-webkit-details-marker{display:none}
details[open] summary svg{transform:rotate(180deg)}
.picker summary{display:none}
.tools{padding:15px}
label{border-radius:9px;border:1px solid #2d3b43;background:#0d151a;color:var(--faint);padding:0 12px;gap:9px}
label:focus-within{border-color:var(--accent)}
input{padding:10px 0;min-width:0;width:100%;border:0;background:none;color:var(--ink);font-size:14px}
input:focus-visible{outline:none}
input::placeholder{color:var(--faint)}
.choices{position:relative;overflow-y:auto;max-height:var(--list);padding:0 10px 12px;scrollbar-color:#385059 transparent;scrollbar-width:thin;overscroll-behavior:contain}
.choices h3,.eyebrow{font-size:11.5px;font-weight:700;letter-spacing:.11em;text-transform:uppercase}
.choices h3{color:var(--faint);padding:6px 12px}
.choices section+section{margin-top:13px}
.choices a{padding:9px 12px;line-height:21px;border-radius:8px;color:#cfd9dd;font-size:14px}
.choices [aria-current]{background:#183630;font-weight:600;color:var(--accent)}
.choices p{padding:12px;color:var(--muted)}
.dot{margin-left:auto;background:var(--accent);width:6px;height:6px;border-radius:50%}
.days a{display:block;font-size:13px}
.days strong{display:block;font-size:14px;font-weight:600}
.board{overflow:hidden}
.boardhead{padding:23px 26px;min-height:101px;position:relative}
.boardhead div:first-child{margin-right:auto;min-width:0}
.player-search{width:min(190px,32%);flex-shrink:0}
#no-player{text-align:center;padding:40px 10px;color:var(--muted)}
h2{font-size:26px;letter-spacing:-.03em;line-height:1.25;font-weight:650}
.eyebrow{margin-bottom:4px}
#notice{position:absolute;right:26px;top:6px;font-size:12px}
table{width:100%;border-collapse:collapse;table-layout:fixed;font-size:14px;font-variant-numeric:tabular-nums}
th,td{text-align:right;font-weight:400;padding:13px 10px;color:#c2ced4;border-bottom:1px solid var(--border)}
thead th{font-weight:550;font-size:13px;color:var(--muted);background:#0f171b;border-top:1px solid var(--border);padding-block:11px}
tr>:first-child{width:85px;text-align:center}
tr>:nth-child(2){width:auto;text-align:left}
tr>:nth-child(3){width:18%}
tr>:nth-child(4){width:17%}
.date{width:23%;padding-right:26px}
tbody th{font-size:15px;color:var(--ink);font-weight:550;overflow-wrap:anywhere}
tbody tr:hover{background:#18252b}
.score{color:var(--ink);font-weight:650;font-size:16px}
.score small{font-weight:400;color:var(--muted)}
.rank{display:inline-grid;place-items:center;min-width:29px;height:28px;border-radius:7px;color:var(--muted)}
tbody tr:nth-child(1) .rank{color:#ffd57d;background:#403324;font-weight:700}
tbody tr:nth-child(2) .rank{color:#d7e4f2;background:#2c3944;font-weight:700}
tbody tr:nth-child(3) .rank{color:#f2ad84;background:#3d2c26;font-weight:700}
tbody tr:first-child .score{color:var(--accent)}
.empty{display:flex;flex-direction:column;align-items:center;justify-content:center;min-height:clamp(263px,calc(100dvh - 522px),480px);padding:30px;text-align:center}
.trophy{width:112px;margin-bottom:12px}
.empty h3{font-size:21px;font-weight:620;letter-spacing:-.02em}
.empty p{color:var(--muted);font-size:14px;max-width:350px;margin:6px 0 19px}
.empty .button{color:var(--accent);background:#183630}
.empty .button:hover{background:#1b493d}
footer{justify-content:space-between;padding:15px 26px;gap:12px;color:var(--faint);font-size:12.5px}
.empty+footer{border-top:1px solid var(--border)}
dialog{max-width:min(440px,92%);padding:25px;box-shadow:0 30px 90px #0008;color:var(--ink)}
dialog::backdrop{background:#010609b8;backdrop-filter:blur(4px)}
dialog .row{justify-content:space-between}
ol{padding-left:22px}
li{padding:4px 0 4px 5px;color:#c3d1d6}
li::marker{font-weight:700;color:var(--accent)}
li b{font-weight:600;color:var(--ink)}
dialog details{border-block:1px solid var(--border);margin:18px 0 22px}
dialog summary{font-size:14px;padding-inline:0}
dialog p{color:var(--muted);padding-bottom:14px;font-size:14px}
dialog p a{text-decoration:underline}
dialog code{font-size:13px}
@media(max-width:980px){
	.boardhead{flex-wrap:wrap}
	.boardhead div:first-child{max-width:calc(100% - 104px)}
	.player-search{order:1;width:100%;margin-top:5px}
}
@media(min-width:761px) and (max-width:980px){
	.content{grid-template-columns:220px minmax(0,1fr);gap:14px}
	.date{display:none}
	tr>:first-child{width:62px}tr>:nth-child(3),tr>:nth-child(4){width:23%}
	footer span{display:none}
}
@media(max-width:760px){
	.wrap{width:92%}
	header .wrap{height:62px}
	.brand{font-size:18px;gap:5px}
	.brand svg{width:29px}
	.subtle{padding-inline:6px;font-size:13px}
	.subtle svg,header .button span,.date{display:none}
	header .button{padding:0;width:40px}
	.hero{padding:29px 0 20px}
	.hero p{font-size:14px}
	.range{opacity:.55;width:48%;top:40%}
	.tabs{gap:23px;margin-bottom:16px;font-size:14px}
	.content{grid-template-columns:minmax(0,1fr);gap:12px}
	.picker{position:static;--list:285px}
	.picker summary{display:flex}
	.tools{padding-top:0}
	input{font-size:16px}
	.boardhead{padding:16px;min-height:85px;gap:7px}
	h2{font-size:22px}
	#notice:not(:empty){right:12px;top:2px;font-size:11px}
	tr>:first-child{width:53px}
	tr>:nth-child(3){width:23%}
	tr>:nth-child(4){width:22%;padding-right:13px}
	th,td{font-size:13px;padding:11px 5px}
	thead th{font-size:12px}
	tbody th,.score{font-size:14px}
	footer{padding:12px 16px;font-size:12px}
	.empty{min-height:270px;padding:30px 20px}
}
@media(max-width:550px){
	footer span{display:none}
	.range{width:38%;right:-4%;top:33%;opacity:.56}
}
@media(max-width:390px){
	.range{display:none}
	.eyebrow{font-size:10.5px;letter-spacing:.07em}
	.subtle{font-size:12px;padding:0}
	.brand{font-size:16px}
	.hero p{font-size:13px}
	.tabs{gap:17px}
	tr>:nth-child(4){width:25%}
	tr>:first-child{width:45px}
}
`;
