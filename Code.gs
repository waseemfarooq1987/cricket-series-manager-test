function doPost(e) {
  try {
    var payload = JSON.parse((e && e.postData && e.postData.contents) || "{}");
    if (payload.action === "syncTournaments") return syncTournamentArchives_(payload);
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    writeTable_(ss, "AppData", [["Last synced at","Payload JSON","Delivery count"], [new Date(), JSON.stringify(payload), (payload.balls || []).length]]);
    var t = payload.tournament || {};
    writeTable_(ss, "Tournament", [["Tournament name","Format","Default overs","Last synced"], [t.name || "Cricket Tournament", t.format || "custom", t.defaultOvers || 10, new Date()]]);
    var teams = [["Team name"]];
    (payload.teams || []).forEach(function(x){ teams.push([x]); });
    writeTable_(ss, "Teams", teams);
    var players = [["Player name","Team","Role","Jersey number"]];
    (payload.players || []).forEach(function(p){
      var d = (payload.playerDetails || {})[p[1] + "|" + p[0]] || {};
      players.push([p[0], p[1], d.role || "", d.jersey || ""]);
    });
    writeTable_(ss, "Players", players);
    var fixtures = [["Match ID","Round","Team A","Team B","Overs","Completed","Result","Summary"]];
    (payload.matches || []).forEach(function(m){ fixtures.push([m.id || "",m.round || "",m.a || "",m.b || "",m.overs || 10,!!m.completed,m.result || "",m.summary || ""]); });
    writeTable_(ss, "Fixtures", fixtures);
    var deliveries = [["Match ID","Innings","Ball type","Batting team","Bowling team","Striker","Non-striker","Bowler","Batter runs","Extras","Total","Legal ball","Wicket","Dismissed batter","Dismissal"]];
    (payload.balls || []).forEach(function(b){ deliveries.push([b.match || "",b.innings || "",b.type || "",b.battingTeam || "",b.bowlingTeam || "",b.striker || "",b.non || "",b.bowler || "",b.batter || 0,b.extra || 0,b.total || 0,!!b.legal,!!b.wicket,b.dismissed || "",b.dismissal || ""]); });
    writeTable_(ss, "Deliveries", deliveries);
    return json_({ok:true, deliveries:(payload.balls || []).length, teams:teams.length-1, players:players.length-1, fixtures:fixtures.length-1});
  } catch (err) {
    return json_({ok:false,error:String(err)});
  }
}
function doGet(e) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var action = e && e.parameter ? e.parameter.action : "";
  if (action === "capabilities") return json_({ok:true,tournamentArchiveVersion:1});
  if (action === "listTournaments") {
    var index = ss.getSheetByName("Tournament Archive");
    if (!index || index.getLastRow() < 2) return json_({ok:true,tournaments:[]});
    var rows = index.getRange(2,1,index.getLastRow()-1,5).getValues();
    return json_({ok:true,tournaments:rows.map(function(r){return {id:String(r[0]),name:String(r[1]),archived:!!r[2],updatedAt:String(r[3]),deliveries:Number(r[4])||0};})});
  }
  if (action === "getTournament") {
    var id = String((e.parameter && e.parameter.id) || "");
    if (!id) return json_({ok:false,error:"Missing tournament id"});
    var key = archiveKey_(id), prefix = "Archive_" + key + "_";
    var meta = readRows_(ss,prefix+"Meta"), roster = readRows_(ss,prefix+"Roster"), fixtures = readRows_(ss,prefix+"Fixtures"), deliveries = readRows_(ss,prefix+"Deliveries"), stateChunks = readRows_(ss,prefix+"State");
    if (!meta.length) return json_({ok:false,error:"Tournament archive not found"});
    var fullData = stateChunks.length ? JSON.parse(stateChunks.map(function(r){return r[1];}).join("")) : null;
    return json_({ok:true,tournament:{id:id,name:meta[0][0],archived:meta[0][1]===true,data:fullData || {tournamentName:meta[0][0],tournamentFormat:meta[0][3],defaultOvers:Number(meta[0][4])||10,teams:roster.filter(function(r){return r[0]==="TEAM";}).map(function(r){return r[1];}),players:roster.filter(function(r){return r[0]==="PLAYER";}).map(function(r){return [r[1],r[2]];}),playerDetails:JSON.parse(meta[0][5]||"{}"),matches:fixtures.map(function(r){return {id:r[0],round:r[1],a:r[2],b:r[3],overs:Number(r[4])||10,completed:r[5]===true,result:r[6],summary:r[7]};}),balls:deliveries.map(function(r){return {match:r[0],innings:Number(r[1]),type:r[2],battingTeam:r[3],bowlingTeam:r[4],striker:r[5],non:r[6],bowler:r[7],batter:Number(r[8])||0,extra:Number(r[9])||0,total:Number(r[10])||0,legal:r[11]===true,wicket:r[12]===true,dismissed:r[13],dismissal:r[14],id:r[15]||""};}),selectedMatch:fixtures.length?fixtures[0][0]:"",innings:1}}});
  }
  var sh = ss.getSheetByName("AppData");
  if (!sh || sh.getLastRow() < 2) return json_({ok:true,data:null});
  return json_({ok:true,data:sh.getRange(2,2).getValue()});
}
function syncTournamentArchives_(payload) {
  var ss = SpreadsheetApp.getActiveSpreadsheet(), list = payload.tournaments || [], indexRows = [["Tournament ID","Tournament name","Archived","Last synced","Delivery count"]];
  var total = 0;
  list.forEach(function(item) {
    if (!item || !item.id || !item.data) return;
    var d=item.data, key=archiveKey_(item.id), prefix="Archive_"+key+"_";
    var teams=d.teams||[], players=d.players||[], matches=d.matches||[], balls=d.balls||[], details=d.playerDetails||{};
    writeManaged_(ss,prefix+"Meta",[["Tournament name","Archived","Last synced","Format","Default overs","Player details JSON"],[d.tournamentName||item.name||"Tournament",!!item.archived,new Date(),d.tournamentFormat||"custom",Number(d.defaultOvers)||10,JSON.stringify(details)]]);
    var snapshot=JSON.stringify(d), chunks=[["Chunk number","JSON data"]];
    for(var ci=0;ci<snapshot.length;ci+=45000) chunks.push([chunks.length,snapshot.slice(ci,ci+45000)]);
    writeManaged_(ss,prefix+"State",chunks);
    var roster=[["Record type","Name","Team","Role","Jersey"]];
    teams.forEach(function(t){roster.push(["TEAM",t,"","",""]);});
    players.forEach(function(p){var pd=details[p[1]+"|"+p[0]]||{};roster.push(["PLAYER",p[0],p[1],pd.role||"",pd.jersey||""]);});
    writeManaged_(ss,prefix+"Roster",roster);
    var fixtures=[["Match ID","Round","Team A","Team B","Overs","Completed","Result","Summary"]];
    matches.forEach(function(m){fixtures.push([m.id||"",m.round||"",m.a||"",m.b||"",m.overs||10,!!m.completed,m.result||"",m.summary||""]);});
    writeManaged_(ss,prefix+"Fixtures",fixtures);
    var deliveries=[["Match ID","Innings","Ball type","Batting team","Bowling team","Striker","Non-striker","Bowler","Batter runs","Extras","Total","Legal ball","Wicket","Dismissed batter","Dismissal","Delivery ID"]];
    balls.forEach(function(b){deliveries.push([b.match||"",b.innings||"",b.type||"",b.battingTeam||"",b.bowlingTeam||"",b.striker||"",b.non||"",b.bowler||"",b.batter||0,b.extra||0,(b.total!==undefined?b.total:(Number(b.batter||0)+Number(b.extra||0))),b.legal===true,b.wicket===true,b.dismissed||"",b.dismissal||"",b.id||""]);});
    writeManaged_(ss,prefix+"Deliveries",deliveries);
    total+=balls.length;
    indexRows.push([item.id,d.tournamentName||item.name||"Tournament",!!item.archived,new Date(),balls.length]);
  });
  writeManaged_(ss,"Tournament Archive",indexRows);
  return json_({ok:true,tournaments:indexRows.length-1,deliveries:total,message:"Tournament archives saved to separate tabs."});
}
function archiveKey_(id) { return String(id).replace(/[^A-Za-z0-9_-]/g,"").slice(0,32) || "Unknown"; }
function writeManaged_(ss,name,rows) {
  var sh=ss.getSheetByName(name)||ss.insertSheet(name);
  sh.clearContents();
  if(rows.length) sh.getRange(1,1,rows.length,rows[0].length).setValues(rows);
  sh.setFrozenRows(1);
}
function readRows_(ss,name) {
  var sh=ss.getSheetByName(name);
  if(!sh||sh.getLastRow()<2)return [];
  return sh.getRange(2,1,sh.getLastRow()-1,sh.getLastColumn()).getValues();
}
function writeTable_(ss, name, rows) {
  var sh = ss.getSheetByName(name) || ss.insertSheet(name);
  sh.clearContents();
  if (rows.length && rows[0].length) sh.getRange(1,1,rows.length,rows[0].length).setValues(rows);
  sh.setFrozenRows(1);
}
function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
