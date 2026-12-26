"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const rules=require("../scoring-rules.js");
test("No-ball activates free hit",()=>assert.equal(rules.freeHitActive([{type:"No Ball",legal:false}]),true));
test("Wide on free hit does not consume it",()=>assert.equal(rules.freeHitActive([{type:"No Ball",legal:false},{type:"Wide",legal:false}]),true));
test("another no-ball renews free hit",()=>assert.equal(rules.freeHitActive([{type:"No Ball",legal:false},{type:"No Ball",legal:false}]),true));
test("next legal delivery consumes free hit",()=>assert.equal(rules.freeHitActive([{type:"No Ball",legal:false},{type:"Legal",legal:true}]),false));
test("a later no-ball reactivates free hit",()=>assert.equal(rules.freeHitActive([{type:"No Ball",legal:false},{type:"Legal",legal:true},{type:"No Ball",legal:false}]),true));
test("Free Hit permits only specified dismissals",()=>{
 for(const k of ["Run Out","Obstructing the Field","Hit the Ball Twice"]) assert.equal(rules.freeHitDismissalAllowed(k),true);
 for(const k of ["Bowled","Caught","LBW","Stumped","Hit Wicket"]) assert.equal(rules.freeHitDismissalAllowed(k),false);
});
test("Wide and No-ball are not legal deliveries",()=>{assert.equal(rules.deliveryIsLegal("Wide"),false);assert.equal(rules.deliveryIsLegal("No Ball"),false);assert.equal(rules.deliveryIsLegal("Bye"),true);});
test("wide completed runs exclude the one-run penalty",()=>assert.equal(rules.completedRuns("Wide",0,3),3));
test("no-ball completed runs include bat and other extras, not penalty",()=>assert.equal(rules.completedRuns("No Ball",2,1),3));

test("bowler is not credited for run out, obstructing the field or hit the ball twice",()=>{
 for(const k of ["Run Out","Retired Hurt","Retired Out","Obstructing the Field","Hit the Ball Twice"]) assert.equal(rules.bowlerWicketCredited(k),false);
 for(const k of ["Bowled","Caught","LBW","Stumped","Hit Wicket"]) assert.equal(rules.bowlerWicketCredited(k),true);
});

// Keep this workflow run aligned with the latest app-side scorecard and Undo fixes.

test("batter balls faced excludes wides but includes no-balls",()=>{
 assert.equal(rules.batterFacedBall("Wide"),false);
 assert.equal(rules.batterFacedBall("No Ball"),true);
 for(const k of ["Legal","Bye","Leg Bye"]) assert.equal(rules.batterFacedBall(k),true);
});
test("bowler runs conceded exclude byes and leg-byes only",()=>{
 assert.equal(rules.bowlerRunsConceded({type:"Bye",total:3}),0);
 assert.equal(rules.bowlerRunsConceded({type:"Leg Bye",total:2}),0);
 assert.equal(rules.bowlerRunsConceded({type:"Wide",total:3}),3);
 assert.equal(rules.bowlerRunsConceded({type:"No Ball",total:4}),4);
 assert.equal(rules.bowlerRunsConceded({type:"Legal",total:6}),6);
});
test("bowler wicket total excludes non-bowler dismissals",()=>{
 const balls=[
  {wicket:true,dismissal:"Bowled"},{wicket:true,dismissal:"Caught"},
  {wicket:true,dismissal:"Run Out"},{wicket:true,dismissal:"Obstructing the Field"}
 ];
 assert.equal(rules.bowlerWickets(balls),2);
});

test("sample innings reconciles team, batting, extras and bowling figures",()=>{
 const sample=[
  {type:"Legal",legal:true,batter:4,extra:0,total:4},
  {type:"Wide",legal:false,batter:0,extra:2,total:2},
  {type:"No Ball",legal:false,batter:2,extra:1,total:3},
  {type:"Bye",legal:true,batter:0,extra:2,total:2},
  {type:"Legal",legal:true,batter:0,extra:0,total:0,wicket:true,dismissal:"Bowled"},
  {type:"Leg Bye",legal:true,batter:0,extra:1,total:1}
 ];
 assert.deepEqual(rules.inningsSummary(sample),{
  total:12,wickets:1,legalBalls:4,batterRuns:6,extras:6,
  bowlerRuns:9,bowlerWickets:1,batterBallsFaced:5
 });
});
test("run out adds team wicket but not bowler wicket",()=>{
 const sample=[{type:"Legal",legal:true,total:1,batter:1,extra:0,wicket:true,dismissal:"Run Out"}];
 const summary=rules.inningsSummary(sample);
 assert.equal(summary.wickets,1);
 assert.equal(summary.bowlerWickets,0);
});

test("strike rotates on odd completed runs and end of a legal over",()=>{
 assert.equal(rules.shouldSwapEnds(1,true,0),true);
 assert.equal(rules.shouldSwapEnds(2,true,0),false);
 assert.equal(rules.shouldSwapEnds(0,true,5),true);
 assert.equal(rules.shouldSwapEnds(0,false,5),false);
 assert.equal(rules.shouldSwapEnds(3,false,5),true);
});
test("current over includes wides but counts only six legal balls",()=>{
 const balls=[
  {legal:true,id:1},{legal:false,id:"Wd"},{legal:true,id:2},
  {legal:true,id:3},{legal:true,id:4},{legal:true,id:5},
  {legal:true,id:6},{legal:false,id:"Wd2"}
 ];
 assert.deepEqual(rules.currentOverDeliveries(balls).map(x=>x.id),["Wd2"]);
 const mid=balls.slice(0,6);
 assert.deepEqual(rules.currentOverDeliveries(mid).map(x=>x.id),[1,"Wd",2,3,4,5]);
});

test("innings stops at ten wickets or configured over limit",()=>{
 assert.equal(rules.inningsCanContinue(9,59,10),true);
 assert.equal(rules.inningsCanContinue(10,59,10),false);
 assert.equal(rules.inningsCanContinue(8,60,10),false);
 assert.equal(rules.inningsCanContinue(8,119,20),true);
 assert.equal(rules.inningsCanContinue(8,120,20),false);
});

test("legacy delivery records without legal and total fields remain scoreable",()=>{
 const legacy=[
  {type:"Legal",batter:2,extra:0},
  {type:"Wide",batter:0,extra:2},
  {type:"Bye",batter:0,extra:1}
 ];
 assert.equal(rules.isLegalBall(legacy[0]),true);
 assert.equal(rules.isLegalBall(legacy[1]),false);
 assert.equal(rules.deliveryTotal(legacy[0]),2);
 assert.equal(rules.bowlerRunsConceded(legacy[0]),2);
 assert.equal(rules.bowlerRunsConceded(legacy[2]),0);
 assert.equal(rules.inningsSummary(legacy).total,5);
 assert.equal(rules.inningsSummary(legacy).legalBalls,2);
 assert.deepEqual(rules.currentOverDeliveries(legacy),legacy);
});
test("legacy no-ball correctly consumes free hit on next legal delivery",()=>{
 assert.equal(rules.freeHitActive([{type:"No Ball"},{type:"Wide"},{type:"Legal"}]),false);
});

test("strike changes are cumulative: odd run on sixth ball cancels over-end change",()=>{assert.equal(rules.shouldSwapEnds(1,true,5),false);assert.equal(rules.shouldSwapEnds(2,true,5),true);assert.equal(rules.shouldSwapEnds(1,false,5),true);});

test("wicket removes the correct batter after an odd completed run",()=>{
 const next=rules.advanceBatters("A","B",1,true,0,"A");
 assert.deepEqual(next,{striker:"B",non:""});
});
test("wicket removes non-striker without changing striker on an even run",()=>{
 const next=rules.advanceBatters("A","B",2,true,0,"B");
 assert.deepEqual(next,{striker:"A",non:""});
});
test("odd-run and over-end rotations cancel before dismissed batter is removed",()=>{
 const next=rules.advanceBatters("A","B",1,true,5,"B");
 assert.deepEqual(next,{striker:"A",non:""});
});
test("non-wicket delivery advances batters only when required",()=>{
 assert.deepEqual(rules.advanceBatters("A","B",1,true,0,""),{striker:"B",non:"A"});
});

test("bowler cannot bowl consecutive overs",()=>{
 const prev=[{legal:true,bowler:"A"},{legal:true,bowler:"A"},{legal:true,bowler:"A"},{legal:true,bowler:"A"},{legal:true,bowler:"A"},{legal:true,bowler:"A"}];
 assert.equal(rules.bowlerCanStartOver(prev,"A",10).allowed,false);
 assert.equal(rules.bowlerCanStartOver(prev,"B",10).allowed,true);
});
test("bowler cannot be changed during an over",()=>{
 const balls=[{legal:true,bowler:"A"},{legal:false,bowler:"A"}];
 assert.equal(rules.bowlerCanStartOver(balls,"A",10).allowed,true);
 assert.equal(rules.bowlerCanStartOver(balls,"B",10).allowed,false);
});
test("bowler quota is ceil of overs divided by five",()=>{
 const balls=[];for(let i=0;i<12;i++)balls.push(...Array.from({length:6},()=>({legal:true,bowler:"A"})));
 assert.equal(rules.bowlerCanStartOver(balls,"A",10).allowed,false);
 assert.equal(rules.bowlerCanStartOver(balls,"B",10).allowed,true);
});
test("chase status returns wickets, runs, tie and incomplete outcomes",()=>{
 assert.deepEqual(rules.chaseStatus(100,101,3,50,10),{complete:true,result:"Chasing team won by 7 wickets"});
 assert.deepEqual(rules.chaseStatus(100,80,10,40,10),{complete:true,result:"Defending team won by 20 runs"});
 assert.deepEqual(rules.chaseStatus(100,100,8,60,10),{complete:true,result:"Match tied"});
 assert.deepEqual(rules.chaseStatus(100,80,2,40,10),{complete:false,result:""});
});

test("tournament table awards win two points and tie one point",()=>{
 const matches=[{id:"1",a:"A",b:"B",overs:2,completed:true,result:"A won by 5 runs"},{id:"2",a:"A",b:"B",overs:2,completed:true,result:"Match tied"}];
 const balls=[
  {match:"1",innings:1,battingTeam:"A",bowlingTeam:"B",type:"Legal",legal:true,batter:10,extra:0,total:10,striker:"P",bowler:"Q"},
  {match:"1",innings:2,battingTeam:"B",bowlingTeam:"A",type:"Legal",legal:true,batter:5,extra:0,total:5,striker:"R",bowler:"S"},
  {match:"2",innings:1,battingTeam:"A",bowlingTeam:"B",type:"Legal",legal:true,batter:8,extra:0,total:8,striker:"P",bowler:"Q"},
  {match:"2",innings:2,battingTeam:"B",bowlingTeam:"A",type:"Legal",legal:true,batter:8,extra:0,total:8,striker:"R",bowler:"S"}
 ];
 const table=rules.tournamentStats(matches,balls,["A","B"],2).standings;
 assert.equal(table.find(x=>x.team==="A").points,3);
 assert.equal(table.find(x=>x.team==="B").points,1);
});
test("player leaderboard counts batter runs and credited wickets only",()=>{
 const balls=[
  {striker:"P",battingTeam:"A",batter:4,type:"Legal"},
  {striker:"P",battingTeam:"A",batter:6,type:"Legal"},
  {striker:"R",battingTeam:"B",batter:1,type:"Legal",wicket:true,dismissed:"R",dismissal:"Run Out",bowler:"Q",bowlingTeam:"A"},
  {striker:"R",battingTeam:"B",batter:0,type:"Legal",wicket:true,dismissed:"R",dismissal:"Bowled",bowler:"Q",bowlingTeam:"A"}
 ];
 const players=rules.tournamentStats([],balls,["A","B"],10).players;
 assert.equal(players.find(x=>x.player==="P").runs,10);
 assert.equal(players.find(x=>x.player==="Q").wickets,1);
});

test("player career stats calculate batting average strike rate and bowling economy",()=>{
 const balls=[
  {striker:"P",battingTeam:"A",batter:4,type:"Legal",legal:true,total:4,bowler:"Q",bowlingTeam:"B"},
  {striker:"P",battingTeam:"A",batter:6,type:"No Ball",legal:false,extra:1,total:7,bowler:"Q",bowlingTeam:"B"},
  {striker:"P",battingTeam:"A",batter:0,type:"Legal",legal:true,total:0,wicket:true,dismissed:"P",dismissal:"Bowled",bowler:"Q",bowlingTeam:"B"}
 ];
 const p=rules.tournamentStats([],balls,["A","B"],10).players.find(x=>x.player==="P");
 const q=rules.tournamentStats([],balls,["A","B"],10).players.find(x=>x.player==="Q");
 assert.equal(p.runs,10);assert.equal(p.balls,3);assert.equal(p.outs,1);assert.equal(p.average,10);
 assert.equal(p.strikeRate,10/3*100);
 assert.equal(q.bowlingRuns,11);assert.equal(q.bowlingBalls,2);assert.equal(q.wickets,1);assert.equal(q.economy,33);
});
