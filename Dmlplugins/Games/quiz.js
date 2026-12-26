const HTML_APP = `
<!DOCTYPE html>
<html>
<head>
<meta name="viewport" content="width=device-width, initial-scale=1">
<style>
body{background:#080d1b;color:white;font-family:Arial;text-align:center;padding:20px}
.box{background:#141e35;padding:20px;border-radius:16px;max-width:450px;margin:auto}
h2{color:#00e5ff}
button{display:block;width:100%;padding:14px;margin:10px 0;border:0;border-radius:10px;background:#263957;color:white;font-size:16px}
button:active{background:#00a9c7}
#result{color:#00ff99;font-weight:bold;margin:15px}
</style>
</head>
<body>
<div class="box">
<h2>🧠 MAKER QUIZ</h2>
<p id="progress">Question 1</p>
<h3 id="question">Loading...</h3>
<div id="answers"></div>
<p id="result"></p>
<p id="score">Score: 0</p>
<button id="next" onclick="nextQuestion()" style="display:none;background:#007f9e">NEXT QUESTION</button>
</div>
<script>
const questions = [
{q:"What is the capital city of Tanzania?",a:["Dodoma","Dar es Salaam","Arusha","Mwanza"],c:0},
{q:"How many days are in a week?",a:["5","6","7","8"],c:2},
{q:"Which planet is known as the Red Planet?",a:["Earth","Mars","Jupiter","Venus"],c:1},
{q:"What is 10 x 5?",a:["15","40","50","60"],c:2},
{q:"Which animal is known as the King of the Jungle?",a:["Elephant","Lion","Tiger","Leopard"],c:1},
{q:"What is the largest ocean?",a:["Indian","Atlantic","Arctic","Pacific"],c:3},
{q:"Which language is mainly used to structure web pages?",a:["HTML","CSS","Python","SQL"],c:0},
{q:"How many months are in a year?",a:["10","11","12","13"],c:2}
];
let index=0,score=0,answered=false;
function showQuestion(){
answered=false;
document.getElementById("result").textContent="";
document.getElementById("next").style.display="none";
document.getElementById("progress").textContent="Question "+(index+1)+" of "+questions.length;
document.getElementById("question").textContent=questions[index].q;
document.getElementById("score").textContent="Score: "+score;
const area=document.getElementById("answers");
area.innerHTML="";
questions[index].a.forEach((answer,i)=>{
const b=document.createElement("button");
b.textContent=answer;
b.onclick=()=>checkAnswer(i,b);
area.appendChild(b);
});
}
function checkAnswer(choice,button){
if(answered)return;
answered=true;
const correct=questions[index].c;
if(choice===correct){
score++;
document.getElementById("result").textContent="✅ Correct answer!";
}else{
document.getElementById("result").textContent="❌ Wrong! Correct: "+questions[index].a[correct];
}
document.getElementById("score").textContent="Score: "+score;
Array.from(document.getElementById("answers").children).forEach((b,i)=>{
b.disabled=true;
if(i===correct)b.style.background="#087b50";
else if(i===choice)b.style.background="#9c2838";
});
document.getElementById("next").style.display="block";
}
function nextQuestion(){
index++;
if(index>=questions.length){
document.querySelector(".box").innerHTML="<h2>🏆 QUIZ FINISHED!</h2><h1>"+score+" / "+questions.length+"</h1><p>"+(score>=6?"Excellent work! 🔥":"Good try! Keep practicing 💪")+"</p><button onclick='location.reload()'>PLAY AGAIN</button>";
return;
}
showQuestion();
}
showQuestion();
</script>
</body>
</html>
`;

export default {
  name: 'quiz',
  aliases: ['makerquiz', 'brainquiz'],
  description: 'Play a general knowledge quiz',
  run: async (context) => {
    const { client, m } = context;
    const sock = client.sock || client;
    try {
      const { sendHtmlView } = await import('../../lib/WABuilder.js');
      await sendHtmlView(sock, m.chat, HTML_APP, { quoted: m });
    } catch (error) {
      await client.sendMessage(m.chat, {
        text: '╭─❖ 「 QUIZ 」\n│ Quiz mini-app could not open.\n╰────────────'
      }).catch(() => {});
    }
  }
};
