(function(root){
 "use strict";
 function isLegalBall(ball){return typeof ball.legal==="boolean"?ball.legal:deliveryIsLegal(ball.type)}
 function freeHitActive(deliveries){
  let active=false;
  for(const ball of deliveries||[]){
   if(active&&isLegalBall(ball)) active=false;
   if(ball.type==="No Ball") active=true;
  }
  return active;
 }
 function freeHitDismissalAllowed(kind){
  return ["Run Out","Obstructing the Field","Hit the Ball Twice"].includes(kind);
 }
 function deliveryIsLegal(type){return !["Wide","No Ball"].includes(type)}
 function bowlerWicketCredited(kind){return !["Run Out","Retired Hurt","Retired Out","Obstructing the Field","Hit the Ball Twice"].includes(kind)}
 function completedRuns(type,batter,extras){
  return type==="Wide" ? extras : batter+extras;
 }
 function batterFacedBall(type){return type!=="Wide"}
 function deliveryTotal(ball){return typeof ball.total==="number"?ball.total:(ball.batter||0)+(ball.extra||0)}
 function bowlerRunsConceded(ball){return ball.type==="Bye"||ball.type==="Leg Bye"?0:deliveryTotal(ball)}
 function bowlerWickets(deliveries){return (deliveries||[]).filter(ball=>ball.wicket&&bowlerWicketCredited(ball.dismissal)).length}
 function shouldSwapEnds(completed,legal,legalBallsBefore){const oddRuns=Math.abs(completed||0)%2===1;const overEnd=!!legal&&(legalBallsBefore+1)%6===0;return oddRuns!==overEnd}
 function advanceBatters(striker,non,completed,legal,legalBallsBefore,dismissed){
  let nextStriker=striker,nextNon=non;
  if(shouldSwapEnds(completed,legal,legalBallsBefore))[nextStriker,nextNon]=[nextNon,nextStriker];
  if(dismissed===nextStriker)nextStriker="";
  else if(dismissed===nextNon)nextNon="";
  return {striker:nextStriker,non:nextNon};
 }

 function overGroups(deliveries){
  const groups=[];let current=[],legal=0;
  for(const ball of deliveries||[]){current.push(ball);if(isLegalBall(ball)){legal++;if(legal%6===0){groups.push(current);current=[]}}}
  if(current.length)groups.push(current);
  return groups;
 }
 function bowlerCanStartOver(deliveries,bowler,maxOvers){
  const groups=overGroups(deliveries),current=groups.length?groups[groups.length-1]:[];
  const currentLegal=current.filter(isLegalBall).length;
  if(current.length&&currentLegal<6){
   const active=current[0].bowler;
   return active===bowler?{allowed:true,reason:""}:{allowed:false,reason:"Over ke beech bowler change nahi kar sakte."};
  }
  const previous=groups.length?groups[groups.length-1][0].bowler:"";
  if(previous&&previous===bowler)return {allowed:false,reason:"Same bowler lagatar do overs nahi kar sakta."};
  const quota=Math.ceil((maxOvers||10)/5);
  const bowled=groups.filter(g=>g[0].bowler===bowler).length;
  if(bowled>=quota)return {allowed:false,reason:"Bowler ka maximum quota ("+quota+" overs) complete hai."};
  return {allowed:true,reason:""};
 }
 function chaseStatus(firstRuns,secondRuns,secondWickets,secondLegalBalls,maxOvers){
  if(secondRuns>firstRuns)return {complete:true,result:"Chasing team won by "+(10-(secondWickets||0))+" wickets"};
  if((secondWickets||0)>=10||(secondLegalBalls||0)>=(maxOvers||10)*6){
   if(secondRuns===firstRuns)return {complete:true,result:"Match tied"};
   return {complete:true,result:"Defending team won by "+(firstRuns-secondRuns)+" runs"};
  }
  return {complete:false,result:""};
 }
 function currentOverDeliveries(deliveries){const a=deliveries||[];let legal=0,start=0;for(let i=0;i<a.length;i++){if(isLegalBall(a[i])&&++legal%6===0)start=i+1}return a.slice(start)}
 function inningsCanContinue(wickets,legalBalls,maxOvers){return (wickets||0)<10&&(legalBalls||0)<(maxOvers||10)*6}
 function inningsSummary(deliveries){const a=deliveries||[];return {total:a.reduce((s,b)=>s+deliveryTotal(b),0),wickets:a.filter(b=>b.wicket).length,legalBalls:a.filter(isLegalBall).length,batterRuns:a.reduce((s,b)=>s+(b.batter||0),0),extras:a.reduce((s,b)=>s+(b.extra||0),0),bowlerRuns:a.reduce((s,b)=>s+bowlerRunsConceded(b),0),bowlerWickets:bowlerWickets(a),batterBallsFaced:a.filter(b=>batterFacedBall(b.type)).length}}

 function tournamentStats(matches,deliveries,teams,defaultOvers){
  const standings=(teams||[]).map(team=>({team,played:0,won:0,lost:0,tied:0,points:0,forRuns:0,forBalls:0,againstRuns:0,againstBalls:0,nrr:0}));
  const byTeam=Object.fromEntries(standings.map(x=>[x.team,x]));
  const players={};
  const getPlayer=(name,team)=>players[name]||(players[name]={player:name,team:team||"",runs:0,balls:0,fours:0,sixes:0,wickets:0,outs:0,bowlingRuns:0,bowlingBalls:0});
  for(const ball of deliveries||[]){
   const name=ball.striker||"",team=ball.battingTeam||"",bowler=ball.bowler||"";
   if(name){const p=getPlayer(name,team);p.runs+=ball.batter||0;if(batterFacedBall(ball.type))p.balls++;if(ball.batter===4)p.fours++;if(ball.batter===6)p.sixes++;if(ball.wicket&&ball.dismissed===name)p.outs++;}
   if(bowler){const p=getPlayer(bowler,ball.bowlingTeam||"");p.bowlingRuns+=bowlerRunsConceded(ball);if(isLegalBall(ball))p.bowlingBalls++;if(ball.wicket&&bowlerWicketCredited(ball.dismissal))p.wickets++;}
  }
  for(const m of matches||[]){
   if(!m.completed)continue;
   const a=byTeam[m.a],b=byTeam[m.b];if(!a||!b)continue;
   const first=(deliveries||[]).filter(x=>x.match===m.id&&x.innings===1),second=(deliveries||[]).filter(x=>x.match===m.id&&x.innings===2);
   if(!first.length||!second.length)continue;
   const x=inningsSummary(first),y=inningsSummary(second),quota=(m.overs||defaultOvers||10)*6;
   a.played++;b.played++;
   a.forRuns+=x.total;a.forBalls+=x.wickets>=10?quota:x.legalBalls;a.againstRuns+=y.total;a.againstBalls+=y.wickets>=10?quota:y.legalBalls;
   b.forRuns+=y.total;b.forBalls+=y.wickets>=10?quota:y.legalBalls;b.againstRuns+=x.total;b.againstBalls+=x.wickets>=10?quota:x.legalBalls;
   const result=m.result||"";
   if(result.includes("tied")||result.includes("Tied")){a.tied++;b.tied++;a.points++;b.points++}
   else if(result.startsWith(m.a+" won")||result.startsWith(m.a+" ")){a.won++;b.lost++;a.points+=2}
   else if(result.startsWith(m.b+" won")||result.startsWith(m.b+" ")){b.won++;a.lost++;b.points+=2}
  }
  for(const x of standings){const rateFor=x.forBalls?x.forRuns/(x.forBalls/6):0,rateAgainst=x.againstBalls?x.againstRuns/(x.againstBalls/6):0;x.nrr=+(rateFor-rateAgainst).toFixed(3)}
  const playerList=Object.values(players).map(p=>({...p,average:p.outs?p.runs/p.outs:p.runs,strikeRate:p.balls?p.runs/p.balls*100:0,bowlingOvers:Math.floor(p.bowlingBalls/6)+"."+p.bowlingBalls%6,bowlingAverage:p.wickets?p.bowlingRuns/p.wickets:0,economy:p.bowlingBalls?p.bowlingRuns/(p.bowlingBalls/6):0}));
  return {standings:standings.sort((a,b)=>b.points-a.points||b.nrr-a.nrr||b.won-a.won),players:playerList.sort((a,b)=>b.runs-a.runs||b.wickets-a.wickets)};
 }
 const api={freeHitActive,freeHitDismissalAllowed,deliveryIsLegal,completedRuns,bowlerWicketCredited,batterFacedBall,bowlerRunsConceded,deliveryTotal,isLegalBall,bowlerWickets,inningsSummary,shouldSwapEnds,currentOverDeliveries,inningsCanContinue,advanceBatters,overGroups,bowlerCanStartOver,chaseStatus,tournamentStats};
 if(typeof module!=="undefined"&&module.exports) module.exports=api;
 root.CricketScoringRules=api;
})(typeof globalThis!=="undefined"?globalThis:this);
