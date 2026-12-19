const CLASSES={
 Warden:{symbol:'♜',desc:'A steadfast protector. Strength and endurance.',stats:{Might:3,Agility:1,Lore:0,Presence:2}},
 Wayfarer:{symbol:'✥',desc:'A nimble explorer. Speed and resourcefulness.',stats:{Might:1,Agility:3,Lore:2,Presence:0}},
 Arcanist:{symbol:'✦',desc:'A scholar of the arcane. Knowledge and insight.',stats:{Might:0,Agility:1,Lore:3,Presence:2}},
 Envoy:{symbol:'♔',desc:'A silver-tongued diplomat. Wit and persuasion.',stats:{Might:2,Agility:0,Lore:1,Presence:3}}
};
const CHAPTERS=['The Awakening','The Age of Discovery','The Changing Realms','The Master of Time'];
const LOOT=['Lantern of First Light','Seal of the Dawn','Compass of the Far Roads','Key of the Deep Archive','Lunar Silver','Seal of the Twin Kingdoms','Echoing Hourglass','Chronarch’s Crown'];
function newCampaign(cls){if(!CLASSES[cls])throw Error('Unknown class');return {v:1,cls,i:0,vitality:6,focus:2,xp:0,inventory:[],history:[],result:null,boost:false,usedHint:false,done:false}}
function validate(s){return !!(s&&s.v===1&&CLASSES[s.cls]&&Number.isInteger(s.i)&&s.i>=0&&s.i<=40&&Array.isArray(s.history)&&s.history.length===s.i&&Array.isArray(s.inventory)&&Number.isFinite(s.xp)&&Number.isInteger(s.vitality)&&s.vitality>=1&&s.vitality<=6&&Number.isInteger(s.focus)&&s.focus>=0&&s.focus<=8&&typeof s.done==='boolean'&&s.done===(s.i===40)&&(!s.result||s.i<40&&s.result.year===Q[s.i][0]));}
function useFocus(s){if(s.done||s.result||s.focus<1||s.boost||Q[s.i][2]==='puzzle')return s;return {...s,focus:s.focus-1,boost:true}}
function useHint(s){if(s.done||s.result||Q[s.i][2]!=='puzzle')return s;return {...s,usedHint:true}}
function rest(s){if(s.done||s.result||s.vitality===6||s.focus<1||s.boost)return s;return {...s,vitality:6,focus:s.focus-1}}
function resolve(s,choice,roll){if(s.done||s.result)return s;let q=Q[s.i],puzzle=q[2]==='puzzle', opt=q[6][choice];if(!opt)return s;
 let success,critical=false,stat=null,dc=null,bonus=0,total=null,story,label;
 if(puzzle){success=choice===q[7];label=opt;story=success?'The mechanism accepts your answer. The stolen page unfolds before you.':'The lock refuses your answer. You spend time studying the mechanism until the correct solution becomes clear.'}
 else{if(!Number.isInteger(roll)||roll<1||roll>20)throw Error('Invalid roll');let a=opt.split('|');[label,stat]=a;dc=+a[2];bonus=CLASSES[s.cls].stats[stat]+Math.floor(s.i/10)+(s.boost?3:0)-(s.vitality<=2?1:0);total=roll+bonus;critical=roll===20;success=critical||(roll!==1&&total>=dc);story=success?a[3]+'. The page is yours.':q[7];}
 let xp=success?(critical?3:puzzle&&s.usedHint?1:2):1;
 let vitality=success?s.vitality:Math.max(1,s.vitality-1);
 return {...s,vitality,xp:s.xp+xp,result:{year:q[0],lost:s.vitality-vitality,choice:label,success,critical,roll:puzzle?null:roll,stat,dc,bonus,total,story,xp,hint:s.usedHint,boost:s.boost},boost:false,usedHint:false}
}
function advance(s){if(s.done||!s.result)return s;let i=s.i+1,inventory=s.inventory.slice(),focus=s.focus,vitality=s.vitality;let award=null;if(i%5===0){award=LOOT[i/5-1];inventory.push(award);focus=Math.min(8,focus+2);vitality=6}return {...s,i,inventory,focus,vitality,history:[...s.history,{...s.result,award}],result:null,done:i===40}}
if(typeof module!=='undefined')module.exports={CLASSES,CHAPTERS,LOOT,newCampaign,validate,useFocus,useHint,rest,resolve,advance};
