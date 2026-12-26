const HTML_APP = `
<!DOCTYPE html>
<html>
<head>
<meta name="viewport" content="width=device-width, initial-scale=1">
<style>
body{background:#17102b;color:white;font-family:Arial;text-align:center;padding:20px}
.box{background:#291b46;padding:20px;border-radius:18px;max-width:450px;margin:auto}
h2{color:#ffd34e}
.grid{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin:20px 0}
.chest{height:85px;font-size:35px;background:#49316b;border:2px solid #a77bdb;border-radius:12px;color:white}
.chest:disabled{opacity:1}
#result{font-size:18px;font-weight:bold;min-height:45px}
button#again{padding:14px 25px;background:#d99c22;border:0;border-radius:10px;color:#1b102b;font-weight:bold}
</style>
</head>
<body>
<div class="box">
<h2>💎 TREASURE HUNT</h2>
<p>Find the hidden treasure! You have 3 chances.</p>
<div class="grid" id="grid"></div>
<p id="result">Choose a treasure chest.</p>
<p id="chances">Chances: 3</p>
<button id="again" onclick="startGame()" style="display:none">PLAY AGAIN</button>
</div>
<script>
let treasure=0,tries=0,ended=false;
function startGame(){
treasure=Math.floor(Math.random()*9);
tries=0;ended=false;
document.getElementById("result").textContent="Choose a treasure chest.";
document.getElementById("chances").textContent="Chances: 3";
document.getElementById("again").style.display="none";
const grid=document.getElementById("grid");
grid.innerHTML="";
for(let i=0;i<9;i++){
const b=document.createElement("button");
b.className="chest";
b.textContent="📦";
b.onclick=()=>openChest(i,b);
grid.appendChild(b);
}
}
function openChest(i,button){
if(ended||button.disabled)return;
button.disabled=true;
tries++;
if(i===treasure){
button.textContent="💎";
document.getElementById("result").textContent="🎉 YOU FOUND THE TREASURE!";
ended=true;
reveal();
}else{
button.textContent="❌";
document.getElementById("result").textContent="Empty chest! Try again.";
document.getElementById("chances").textContent="Chances: "+(3-tries);
if(tries>=3){
ended=true;
document.getElementById("result").textContent="😢 GAME OVER! Treasure was hidden in chest "+(treasure+1);
reveal();
}
}
}
function reveal(){
const buttons=document.querySelectorAll(".chest");
buttons.forEach((b,i)=>{
b.disabled=true;
if(i===treasure)b.textContent="💎";
});
document.getElementById("again").style.display="inline-block";
}
startGame();
</script>
</body>
</html>
`;

export default {
  name: 'treasure',
  aliases: ['treasurehunt', 'hunt'],
  description: 'Find hidden treasure in a mini-game',
  run: async (context) => {
    const { client, m } = context;
    const sock = client.sock || client;
    try {
      const { sendHtmlView } = await import('../../lib/WABuilder.js');
      await sendHtmlView(sock, m.chat, HTML_APP, { quoted: m });
    } catch (error) {
      await client.sendMessage(m.chat, {
        text: '╭─❖ 「 TREASURE 」\n│ Treasure mini-app could not open.\n╰────────────'
      }).catch(() => {});
    }
  }
};
