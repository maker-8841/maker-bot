const HTML_APP = `
<!DOCTYPE html>
<html>
<head>
<meta name="viewport" content="width=device-width, initial-scale=1">
<style>
body{background:#071b13;color:white;font-family:Arial;text-align:center;padding:20px}
.box{background:#103526;padding:22px;border-radius:18px;max-width:450px;margin:auto}
h2{color:#42ff9b}
button{padding:16px;margin:7px;border:0;border-radius:12px;background:#087b50;color:white;font-size:17px;min-width:85px}
button:disabled{opacity:.5}
#result{font-size:20px;font-weight:bold;margin:20px}
</style>
</head>
<body>
<div class="box">
<h2>⚽ MAKER PENALTY</h2>
<p>Choose where to shoot!</p>
<div>
<button onclick="shoot('LEFT')">⬅ LEFT</button>
<button onclick="shoot('CENTER')">⬆ CENTER</button>
<button onclick="shoot('RIGHT')">RIGHT ➡</button>
</div>
<h2 id="result">Ready?</h2>
<p id="stats">Goals: 0 | Saves: 0</p>
<p id="round">Shots: 0 / 5</p>
<button id="again" onclick="resetGame()" style="display:none">PLAY AGAIN</button>
</div>
<script>
let goals=0,saves=0,shots=0,finished=false;
const directions=["LEFT","CENTER","RIGHT"];
function shoot(direction){
if(finished)return;
const keeper=directions[Math.floor(Math.random()*3)];
shots++;
if(direction===keeper){
saves++;
document.getElementById("result").textContent="🧤 SAVED! Keeper guessed "+keeper;
}else{
goals++;
document.getElementById("result").textContent="🔥 GOOOAL! You shot "+direction;
}
document.getElementById("stats").textContent="Goals: "+goals+" | Saves: "+saves;
document.getElementById("round").textContent="Shots: "+shots+" / 5";
if(shots>=5){
finished=true;
document.getElementById("result").textContent=goals>=3?"🏆 YOU WIN! "+goals+" GOALS":"GAME OVER! "+goals+" GOALS";
document.getElementById("again").style.display="inline-block";
document.querySelectorAll(".box button").forEach(b=>{if(b.id!=="again")b.disabled=true;});
}
}
function resetGame(){
goals=0;saves=0;shots=0;finished=false;
document.getElementById("result").textContent="Ready?";
document.getElementById("stats").textContent="Goals: 0 | Saves: 0";
document.getElementById("round").textContent="Shots: 0 / 5";
document.getElementById("again").style.display="none";
document.querySelectorAll(".box button").forEach(b=>b.disabled=false);
}
</script>
</body>
</html>
`;

export default {
  name: 'penalty',
  aliases: ['penaltygame', 'footballpenalty'],
  description: 'Play a football penalty shootout',
  run: async (context) => {
    const { client, m } = context;
    const sock = client.sock || client;
    try {
      const { sendHtmlView } = await import('../../lib/WABuilder.js');
      await sendHtmlView(sock, m.chat, HTML_APP, { quoted: m });
    } catch (error) {
      await client.sendMessage(m.chat, {
        text: '╭─❖ 「 PENALTY 」\n│ Penalty mini-app could not open.\n╰────────────'
      }).catch(() => {});
    }
  }
};
