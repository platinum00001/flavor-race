/* Flavor Race — tiny WebAudio SFX (taste instruments borrowed from Flavor Escape). Narration hook: assets/audio/<id>.mp3 via SFX.voice(id). */
window.SFX=(()=>{let ctx=null,out,on=true;
function init(){if(ctx){ctx.state==='suspended'&&ctx.resume();return}const A=window.AudioContext||window.webkitAudioContext;if(!A)return;ctx=new A();out=ctx.createGain();out.gain.value=.5;out.connect(ctx.destination)}
function tone(f,{type='sine',dur=.25,vol=.2,at=0,slide=null}={}){if(!ctx||!on)return;const t=ctx.currentTime+at,o=ctx.createOscillator(),g=ctx.createGain();o.type=type;o.frequency.setValueAtTime(f,t);if(slide)o.frequency.exponentialRampToValueAtTime(slide,t+dur);g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(vol,t+.01);g.gain.exponentialRampToValueAtTime(.0001,t+dur);o.connect(g);g.connect(out);o.start(t);o.stop(t+dur+.05)}
const TF={sweet:523.25,sour:587.33,salty:659.25,bitter:392,umami:440},TY={sweet:'sine',sour:'triangle',salty:'sine',bitter:'sawtooth',umami:'sine'};
function play(n,a){if(!ctx||!on)return;switch(n){
case'tap':tone(900,{dur:.05,vol:.06});break;
case'step':tone(220+Math.random()*40,{type:'triangle',dur:.05,vol:.04});break;
case'taste':tone(TF[a]||520,{type:TY[a]||'sine',dur:.4,vol:a==='bitter'?.06:.16});break;
case'log':tone(660,{dur:.12,vol:.12});tone(990,{dur:.2,vol:.1,at:.08});break;
case'scan':tone(1400,{type:'square',dur:.06,vol:.05});tone(1900,{type:'square',dur:.08,vol:.05,at:.1});break;
case'combo':(a||['sweet']).forEach((t,i)=>{tone(TF[t],{type:TY[t],dur:.6,vol:t==='bitter'?.05:.14,at:i*.09});tone(TF[t]*1.5,{dur:.5,vol:.06,at:i*.09+.05})});break;
case'quest':[523,659,784,1046].forEach((f,i)=>tone(f,{dur:.5,vol:.14,at:i*.11}));break;
case'no':tone(260,{type:'triangle',dur:.2,vol:.1,slide:170});break;
case'pop':tone(880,{dur:.08,vol:.08});tone(1320,{dur:.1,vol:.05,at:.04});break;}}
function voice(id){if(!on)return;const a=new Audio('assets/audio/'+id+'.mp3');a.play().catch(()=>{})}
return{init,play,voice,toggle(){on=!on;return on},get on(){return on}}})();
