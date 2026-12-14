import { world, system, ItemStack, EquipmentSlot, EnchantmentType, CustomCommandParamType, CommandPermissionLevel } from '@minecraft/server';
import { ActionFormData, ModalFormData, MessageFormData } from '@minecraft/server-ui';

const NS = 'flypvp';
const KITS = {
  MoneySMP:{icon:'minecraft:emerald',desc:'MoneySMP practice kit',items:[['minecraft:netherite_sword',1],['minecraft:golden_apple',8],['minecraft:ender_pearl',4],['minecraft:totem_of_undying',1],['minecraft:iron_ingot',16]]},
  DiaSMP:{icon:'minecraft:diamond',desc:'Diamond SMP kit',items:[['minecraft:diamond_sword',1],['minecraft:diamond_pickaxe',1],['minecraft:diamond_axe',1],['minecraft:golden_apple',8],['minecraft:ender_pearl',4]]},
  SMP:{icon:'minecraft:iron_sword',desc:'Classic SMP kit',items:[['minecraft:iron_sword',1],['minecraft:iron_pickaxe',1],['minecraft:golden_apple',8],['minecraft:bread',16],['minecraft:ender_pearl',4]]},
  Sword:{icon:'minecraft:diamond_sword',desc:'Sword PvP',items:[['minecraft:diamond_sword',1],['minecraft:bow',1],['minecraft:arrow',32],['minecraft:golden_apple',8]]},
  Axe:{icon:'minecraft:diamond_axe',desc:'Axe and shield PvP',items:[['minecraft:diamond_axe',1],['minecraft:shield',1],['minecraft:bow',1],['minecraft:arrow',16],['minecraft:golden_apple',4]]},
  Mace:{icon:'minecraft:mace',desc:'Mace PvP',items:[['minecraft:mace',1],['minecraft:wind_charge',16],['minecraft:elytra',1],['minecraft:golden_apple',4]]},
  'Spear Mace':{icon:'minecraft:mace',desc:'Spear Mace practice preset',items:[['minecraft:mace',1],['minecraft:trident',1],['minecraft:wind_charge',12],['minecraft:ender_pearl',4]]},
  Cart:{icon:'minecraft:tnt_minecart',desc:'Cart combat practice',items:[['minecraft:netherite_sword',1],['minecraft:tnt_minecart',8],['minecraft:rail',32],['minecraft:flint_and_steel',1],['minecraft:golden_apple',4]]},
  UHC:{icon:'minecraft:golden_apple',desc:'UHC kit',items:[['minecraft:diamond_sword',1],['minecraft:bow',1],['minecraft:arrow',32],['minecraft:water_bucket',1],['minecraft:lava_bucket',1],['minecraft:golden_apple',6],['minecraft:golden_carrot',16]]},
  NethPot:{icon:'minecraft:splash_potion',desc:'Netherite potion PvP',items:[['minecraft:netherite_sword',1],['minecraft:obsidian',32],['minecraft:end_crystal',16],['minecraft:totem_of_undying',1],['minecraft:splash_potion',16]]},
  DiaPot:{icon:'minecraft:diamond_chestplate',desc:'Diamond potion PvP',items:[['minecraft:diamond_sword',1],['minecraft:obsidian',32],['minecraft:end_crystal',16],['minecraft:totem_of_undying',1],['minecraft:splash_potion',16]]}
};
const DEFAULT = {version:1, players:{}, settings:{lobby:{x:0,y:100,z:0},arenas:{},maxFfaPlayers:24,rankedKits:['Sword','Axe','Mace'],queueExpandSeconds:20,rankedQuitPenalty:30,scoreboard:true,scoreboardLines:['§c§lFLYPVP','§f{player}','§7Mode: §f{mode}','§7Tier: §b{rank}','§7Rating: §f{elo}','§7W/L: §f{wins}/{losses}','§7FFA Kills: §f{ffa_kills}'],christmas:true},tiers:[{name:'Rookie',color:'§7',rating:0},{name:'Bronze',color:'§6',rating:100},{name:'Silver',color:'§f',rating:250},{name:'Gold',color:'§e',rating:450},{name:'Diamond',color:'§b',rating:700},{name:'Netherite',color:'§5',rating:1000}],queues:{ranked:[],ffa:[]},duelRequests:{},matches:{},tournament:null,staff:[]};
let db;
const cloneDefault=()=>JSON.parse(JSON.stringify(DEFAULT));
function load(){try{const count=Number(world.getDynamicProperty(`${NS}:chunks`)||0);let raw='';for(let i=0;i<count;i++)raw+=String(world.getDynamicProperty(`${NS}:db:${i}`)||'');db=raw?JSON.parse(raw):cloneDefault();if(!db.players)db.players={};if(!db.settings)db.settings=cloneDefault().settings;if(!db.queues)db.queues={ranked:[],ffa:[]};}catch(e){db=cloneDefault();log(`Data could not be parsed; safe defaults loaded: ${e}`);}}
function save(){try{const raw=JSON.stringify(db);const size=24000;const count=Math.ceil(raw.length/size);if(count>20)throw new Error('Player database exceeds safe 480 KB pack storage limit; export/reset data before continuing.');for(let i=0;i<count;i++)world.setDynamicProperty(`${NS}:db:${i}`,raw.slice(i*size,(i+1)*size));const old=Number(world.getDynamicProperty(`${NS}:chunks`)||0);for(let i=count;i<old;i++)world.setDynamicProperty(`${NS}:db:${i}`,undefined);world.setDynamicProperty(`${NS}:chunks`,count);}catch(e){log(`Save failed: ${e}`);}}
function log(s){try{world.sendMessage(`§c[FlyPvP]§r ${s}`);}catch{}}
function pdata(p){const id=p.id;if(!db.players[id])db.players[id]={name:p.name,stats:{kills:0,deaths:0,duelWins:0,duelLosses:0,ffaKills:0,ffaDeaths:0,tournamentWins:0,rankedWins:0,rankedLosses:0,rating:0,streak:0,highestTier:'Rookie'},tier:'Rookie',history:[],layouts:{},cosmetics:[],mode:'lobby'};db.players[id].name=p.name;return db.players[id];}
function tell(p,s){try{p.sendMessage(`§c[FlyPvP]§r ${s}`);}catch{}}
function admin(p){return p.hasTag('admin')||(p.hasTag('flypvp.admin')||p.hasTag('flypvp_admin'));}
function getPlayers(){return world.getPlayers();}
function legacy_giveKit_1(p,name){const kit=KITS[name];if(!kit)return tell(p,'Unknown kit.');const inv=p.getComponent('minecraft:inventory')?.container;if(!inv)return tell(p,'Inventory unavailable.');inv.clearAll();for(const [id,count] of kit.items){try{inv.addItem(new ItemStack(id,count));}catch(e){tell(p,`Skipped unsupported item ${id}.`);}}pdata(p).lastKit=name;save();tell(p,`Loaded §e${name}§r kit. Armor/enchantments are not yet applied by this preset build.`);}
function form(p,build){try{return build().show(p).catch(()=>({canceled:true}));}catch(e){tell(p,`Menu error: ${e}`);return Promise.resolve({canceled:true});}}
function mainMenu(p){form(p,()=>new ActionFormData().title('§c§lFLYPVP §f✦').body('§7Christmas PvP Practice\n§fChoose a game mode or feature.').button('⚔ Duels').button('☠ Free For All').button('🏆 Tournaments').button('◆ Ranked Duels').button('🎒 Kits & Kit Editor').button('📊 Statistics').button('🥇 Leaderboards').button('✨ Cosmetics').button('⚙ Settings').button('❄ Return to Lobby').button('§cAdmin Panel').button('Staff Directory'));}
function legacy_openMain_1(p){form(p,()=>new ActionFormData().title('§c§lFLYPVP §f✦').body('§7Christmas PvP Practice\n§fChoose a game mode or feature.').button('Duels').button('Free For All').button('Tournaments').button('Ranked Duels').button('Kits & Kit Editor').button('Statistics').button('Leaderboards').button('Cosmetics').button('Settings').button('Return to Lobby').button('Admin Panel').button('Staff Directory')).then(r=>{if(r.canceled)return;switch(r.selection){case 0:duelMenu(p);break;case 1:ffaMenu(p);break;case 2:tournamentMenu(p);break;case 3:rankedMenu(p);break;case 4:kitMenu(p);break;case 5:statsMenu(p);break;case 6:leaderMenu(p);break;case 7:cosmeticsMenu(p);break;case 8:settingsMenu(p);break;case 9:lobby(p);break;case 10:adminMenu(p);break;case 11:staffMenu(p);}});}
function duelMenu(p){form(p,()=>new ActionFormData().title('§cDuels').body('Challenge an online player.').button('Challenge player').button('Accept latest request').button('Decline latest request').button('Back')).then(r=>{if(r.canceled)return;if(r.selection===0)playerPicker(p,'duel');else if(r.selection===1)acceptDuel(p);else if(r.selection===2)declineDuel(p);else openMain(p);});}
function legacy_playerPicker_1(p,kind){const others=getPlayers().filter(x=>x.id!==p.id);if(!others.length)return tell(p,'No other players are online.');const f=new ActionFormData().title('Select player').body('Choose an online player.');for(const x of others)f.button(x.name);form(p,()=>f).then(r=>{if(r.canceled)return;const target=others[r.selection];if(!target)return;if(kind==='duel')kitPicker(p,target);});}
function kitPicker(p,target){const names=Object.keys(KITS);const f=new ActionFormData().title('Choose duel kit').body(`Challenge ${target.name}`);for(const n of names)f.button(n);form(p,()=>f).then(r=>{if(r.canceled)return;const kit=names[r.selection];if(!kit)return;db.duelRequests[target.id]={from:p.id,fromName:p.name,kit,at:system.currentTick};save();tell(p,`Duel request sent to ${target.name} (${kit}).`);tell(target,`${p.name} challenged you to ${kit}. Use /flypvp:duel to open Duels and accept.`);});}
function acceptDuel(p){const req=db.duelRequests[p.id];if(!req)return tell(p,'No pending duel request.');const a=getPlayers().find(x=>x.id===req.from);if(!a){delete db.duelRequests[p.id];save();return tell(p,'Challenger is no longer online.');}if(inMatch(a)||inMatch(p))return tell(p,'One player is already in a match.');startMatch(a,p,req.kit,'duel');delete db.duelRequests[p.id];save();}
function declineDuel(p){if(!db.duelRequests[p.id])return tell(p,'No pending request.');const req=db.duelRequests[p.id];delete db.duelRequests[p.id];save();tell(p,'Duel request declined.');const a=getPlayers().find(x=>x.id===req.from);if(a)tell(a,`${p.name} declined your duel.`);}
function inMatch(p){return !!db.matches[p.id];}
function legacy_startMatch_1(a,b,kit,mode){if(inMatch(a)||inMatch(b))return;const id=`${a.id}|${b.id}|${system.currentTick}`;const arena=db.settings.arenas[kit]||{a:{x:0,y:101,z:0},b:{x:8,y:101,z:0}};db.matches[a.id]={id,opponent:b.id,kit,mode,started:system.currentTick};db.matches[b.id]={id,opponent:a.id,kit,mode,started:system.currentTick};pdata(a).mode=mode;pdata(b).mode=mode;save();try{a.teleport(arena.a,{dimension:world.getDimension('overworld')});b.teleport(arena.b,{dimension:world.getDimension('overworld')});}catch{}giveKit(a,kit);giveKit(b,kit);tell(a,`Match started vs ${b.name} — ${kit}`);tell(b,`Match started vs ${a.name} — ${kit}`);}
function finishMatch(winner,loser,reason='defeat'){const m=db.matches[winner.id];if(!m)return;const wp=pdata(winner),lp=pdata(loser);if(m.mode==='ranked'){wp.stats.rankedWins++;lp.stats.rankedLosses++;wp.stats.rating+=20;lp.stats.rating=Math.max(0,lp.stats.rating-15);wp.stats.streak++;lp.stats.streak=0;wp.history.unshift({result:'W',opponent:loser.name,kit:m.kit,mode:'ranked'});lp.history.unshift({result:'L',opponent:winner.name,kit:m.kit,mode:'ranked'});updateTier(wp);updateTier(lp);}else{wp.stats.duelWins++;lp.stats.duelLosses++;wp.history.unshift({result:'W',opponent:loser.name,kit:m.kit,mode:'duel'});lp.history.unshift({result:'L',opponent:winner.name,kit:m.kit,mode:'duel'});}delete db.matches[winner.id];delete db.matches[loser.id];wp.mode='lobby';lp.mode='lobby';save();tell(winner,`§aVictory!§r ${reason}`);tell(loser,`§cDefeat. §r${winner.name} won.`);lobby(winner);lobby(loser);}
function updateTier(d){const sorted=[...db.tiers].sort((a,b)=>b.rating-a.rating);const tier=sorted.find(t=>d.stats.rating>=t.rating)||db.tiers[0];d.tier=tier.name;const idx=sorted.findIndex(t=>t.name===tier.name);if(idx===0)d.stats.highestTier=tier.name;}
function ffaMenu(p){form(p,()=>new ActionFormData().title('§cFree For All').body('Join the local-world FFA arena.').button('Join FFA').button('Leave FFA').button('FFA stats').button('Back')).then(r=>{if(r.canceled)return;if(r.selection===0)joinFFA(p);else if(r.selection===1)leaveFFA(p);else if(r.selection===2)statsMenu(p);else openMain(p);});}
function joinFFA(p){if(inMatch(p))return tell(p,'Leave your current match first.');if(db.queues.ffa.includes(p.id))return tell(p,'Already in FFA.');if(db.queues.ffa.length>=db.settings.maxFfaPlayers)return tell(p,'FFA is full.');db.queues.ffa.push(p.id);pdata(p).mode='ffa';const spawn=db.settings.arenas.FFA||{x:0,y:101,z:0};try{p.teleport(spawn,{dimension:world.getDimension('overworld')});}catch{}giveKit(p,pdata(p).lastKit&&KITS[pdata(p).lastKit]?pdata(p).lastKit:'Sword');save();tell(p,'Joined FFA. Use /flypvp:ffa to leave.');}
function leaveFFA(p){db.queues.ffa=db.queues.ffa.filter(id=>id!==p.id);pdata(p).mode='lobby';save();lobby(p);}
function legacy_rankedMenu_1(p){const d=pdata(p);form(p,()=>new ActionFormData().title('§6Ranked Duels').body(`Tier: ${d.tier}\nRating: ${d.stats.rating}\nWins/Losses: ${d.stats.rankedWins}/${d.stats.rankedLosses}\nQueue: ${db.queues.ranked.includes(p.id)?'Queued':'Not queued'}`).button('Join ranked queue').button('Leave ranked queue').button('Tier Tests').button('Back')).then(r=>{if(r.canceled)return;if(r.selection===0)joinRanked(p);else if(r.selection===1)leaveRanked(p);else if(r.selection===2)tierTestMenu(p);else openMain(p);});}
function joinRanked(p){if(inMatch(p)||db.queues.ffa.includes(p.id))return tell(p,'Leave your current mode first.');if(db.queues.ranked.includes(p.id))return tell(p,'Already queued.');db.queues.ranked.push(p.id);pdata(p).mode='ranked_queue';save();tell(p,'Joined ranked queue. Matchmaking checks compatible tiers/rating.');matchmake();}
function legacy_leaveRanked_1(p){db.queues.ranked=db.queues.ranked.filter(id=>id!==p.id);pdata(p).mode='lobby';save();tell(p,'Left ranked queue.');}
function matchmake(){const q=db.queues.ranked.filter(id=>getPlayers().some(p=>p.id===id)&&!inMatch(getPlayers().find(p=>p.id===id)));for(let i=0;i<q.length;i++){for(let j=i+1;j<q.length;j++){const a=getPlayers().find(p=>p.id===q[i]),b=getPlayers().find(p=>p.id===q[j]);if(!a||!b||a.id===b.id)continue;const da=pdata(a),dbb=pdata(b);if(Math.abs(da.stats.rating-dbb.stats.rating)<=150){db.queues.ranked=db.queues.ranked.filter(x=>x!==a.id&&x!==b.id);const kit=db.settings.rankedKits[0]||'Sword';startMatch(a,b,kit,'ranked');return;}}}}
function legacy_tierTestMenu_1(p){const d=pdata(p);form(p,()=>new ActionFormData().title('§bTier Tests').body(`Current tier: ${d.tier}\nComplete approved test matches to qualify for configured tiers. This build records admin-awarded tier tests.`).button('View tier hierarchy').button('Request test (admin must review)').button('Back')).then(r=>{if(r.canceled)return;if(r.selection===0)tell(p,db.tiers.map(t=>`${t.color}${t.name} §7(${t.rating} rating)`).join('\n'));else if(r.selection===1){tell(p,'Test request noted. Ask an admin to review your gameplay and award a tier.');pdata(p).testRequested=true;save();}else rankedMenu(p);});}
function legacy_kitMenu_1(p){const names=Object.keys(KITS);const f=new ActionFormData().title('§eKit Library').body('Select one of the 11 presets. This build applies the canonical inventory presets.');for(const n of names)f.button(`${n} — ${KITS[n].desc}`);form(p,()=>f).then(r=>{if(r.canceled)return;const n=names[r.selection];if(n)giveKit(p,n);});}
function legacy_statsMenu_1(p){const s=pdata(p).stats;form(p,()=>new ActionFormData().title('§bStatistics').body(`Kills: ${s.kills}\nDeaths: ${s.deaths}\nK/D: ${(s.kills/Math.max(1,s.deaths)).toFixed(2)}\nDuel W/L: ${s.duelWins}/${s.duelLosses}\nFFA Kills/Deaths: ${s.ffaKills}/${s.ffaDeaths}\nTournament wins: ${s.tournamentWins}\nRanked W/L: ${s.rankedWins}/${s.rankedLosses}\nRating: ${s.rating}\nTier: ${pdata(p).tier}\nStreak: ${s.streak}`).button('Back')).then(()=>openMain(p));}
function legacy_leaderMenu_1(p){const rows=Object.entries(db.players).map(([id,d])=>({name:d.name||id,duels:d.stats?.duelWins||0,ffa:d.stats?.ffaKills||0,rating:d.stats?.rating||0}));const top=(k)=>rows.sort((a,b)=>b[k]-a[k]).slice(0,10).map((x,i)=>`${i+1}. ${x.name} — ${x[k]}`).join('\n')||'No data yet';form(p,()=>new ActionFormData().title('§6Leaderboards').body(`§eDuel Wins\n${top('duels')}\n\n§cFFA Kills\n${top('ffa')}\n\n§bRanked Rating\n${top('rating')}`).button('Back')).then(()=>openMain(p));}
function legacy_tournamentMenu_1(p){const t=db.tournament;form(p,()=>new ActionFormData().title('§6Tournaments').body(t?`Tournament: ${t.name}\nPlayers: ${t.players.length}/${t.limit}\nStatus: ${t.status}`:'No active tournament.').button('Register').button('Back')).then(r=>{if(r.canceled)return;if(r.selection===0){if(!t)return tell(p,'No active tournament.');if(t.players.includes(p.id))return tell(p,'Already registered.');if(t.players.length>=t.limit)return tell(p,'Tournament is full.');t.players.push(p.id);save();tell(p,'Registered for tournament.');}else openMain(p);});}
function legacy_cosmeticsMenu_1(p){form(p,()=>new ActionFormData().title('§dCosmetics').body('Cosmetics are visual-only. This foundation build has no particle unlock catalog configured.').button('Back')).then(()=>openMain(p));}
function settingsMenu(p){form(p,()=>new ActionFormData().title('Settings').body('Scoreboard is currently '+(db.settings.scoreboard?'enabled':'disabled')+'.').button('Toggle scoreboard').button('Back')).then(r=>{if(r.canceled)return;if(r.selection===0){pdata(p).scoreboardOff=!pdata(p).scoreboardOff;save();tell(p,'Scoreboard preference updated.');}else openMain(p);});}
function lobby(p){db.queues.ffa=db.queues.ffa.filter(id=>id!==p.id);db.queues.ranked=db.queues.ranked.filter(id=>id!==p.id);const l=db.settings.lobby;try{p.teleport({x:l.x,y:l.y,z:l.z},{dimension:world.getDimension('overworld')});}catch{}pdata(p).mode='lobby';save();tell(p,'Returned to FlyPvP lobby.');}
function legacy_staffMenu_1(p){const staff=db.staff||[];tell(p,staff.length?staff.map(x=>`${x.rank}: ${x.name} (${getPlayers().some(y=>y.name===x.name)?'online':'offline'})`).join('\n'):'No staff directory entries configured.');}
function legacy_adminMenu_1(p){if(!admin(p))return tell(p,'Admin permission required. Use /tag <player> add admin from world-owner tools.');form(p,()=>new ActionFormData().title('§cAdmin Panel').body('Server configuration and moderation tools.').button('Set lobby to my location').button('Generate basic Christmas spawn').button('Generate kit arena pads').button('Create tournament').button('Award tier to player').button('View diagnostics').button('Back')).then(r=>{if(r.canceled)return;if(r.selection===0){db.settings.lobby={x:Math.floor(p.location.x),y:Math.floor(p.location.y),z:Math.floor(p.location.z)};save();tell(p,'Lobby location saved.');}else if(r.selection===1)generateLobby(p);else if(r.selection===2)generateArenas(p);else if(r.selection===3)createTournament(p);else if(r.selection===4)awardTier(p);else if(r.selection===5)tell(p,`FlyPvP v1.0.0 | Players ${getPlayers().length} | DB bytes ${world.getDynamicPropertyTotalByteCount()} | Ranked queue ${db.queues.ranked.length} | FFA ${db.queues.ffa.length}`);else openMain(p);});}
function createTournament(p){new ModalFormData().title('Create tournament').textField('Tournament name','Winter Cup').slider('Player limit',2,32,2,8).show(p).then(r=>{if(r.canceled)return;db.tournament={name:String(r.formValues[0]||'FlyPvP Cup'),limit:Number(r.formValues[1]||8),players:[],status:'registration'};save();tell(p,'Tournament created.');});}
function awardTier(p){const players=getPlayers();new ModalFormData().title('Award tier').dropdown('Player',players.map(x=>x.name)).dropdown('Tier',db.tiers.map(x=>x.name)).show(p).then(r=>{if(r.canceled)return;const target=players[r.formValues[0]],tier=db.tiers[r.formValues[1]];if(!target||!tier)return;const d=pdata(target);d.tier=tier.name;d.stats.highestTier=tier.name;d.stats.rating=Math.max(d.stats.rating,tier.rating);save();tell(p,`Awarded ${tier.name} to ${target.name}.`);tell(target,`Your tier was set to ${tier.name}.`);});}
function legacy_generateLobby_1(p){const dim=p.dimension,base={x:Math.floor(p.location.x)+5,y:Math.floor(p.location.y)-1,z:Math.floor(p.location.z)+5};const blocks=[];for(let x=-7;x<=7;x++)for(let z=-7;z<=7;z++)blocks.push({x:base.x+x,y:base.y,z:base.z+z,id:'minecraft:snow_block'});for(let x=-1;x<=1;x++)for(let y=0;y<7;y++)blocks.push({x:base.x+x,y:base.y+y+1,z:base.z,id:y===6?'minecraft:gold_block':'minecraft:spruce_log'});let i=0;const job=system.runInterval(()=>{for(let n=0;n<25&&i<blocks.length;n++,i++){const b=blocks[i];try{dim.getBlock({x:b.x,y:b.y,z:b.z}).setType(b.id);}catch{}}if(i>=blocks.length){system.clearRun(job);tell(p,'Basic Christmas spawn generated. This is a compact safe starter build; expand it in creative mode.');}},1);}
function legacy_generateArenas_1(p){const dim=p.dimension,origin={x:Math.floor(p.location.x)+25,y:Math.floor(p.location.y)-1,z:Math.floor(p.location.z)};let idx=0;const names=Object.keys(KITS);const job=system.runInterval(()=>{for(let n=0;n<3&&idx<names.length;n++,idx++){const x=origin.x+(idx%4)*18,z=origin.z+Math.floor(idx/4)*18;for(let dx=-5;dx<=5;dx++)for(let dz=-5;dz<=5;dz++){try{dim.getBlock({x:x+dx,y:origin.y,z:z+dz}).setType('minecraft:smooth_stone');}catch{}}db.settings.arenas[names[idx]]={a:{x:x-3,y:origin.y+2,z},b:{x:x+3,y:origin.y+2,z}};}if(idx>=names.length){system.clearRun(job);save();tell(p,'Generated 11 compact kit arena platforms and saved duel spawn points.');}},1);}
function handleDeath(p,killer){const d=pdata(p);d.stats.deaths++;if(d.mode==='ffa'){d.stats.ffaDeaths++;}const m=db.matches[p.id];if(m){const winner=getPlayers().find(x=>x.id===m.opponent);if(winner)finishMatch(winner,p,'death');else{delete db.matches[p.id];save();lobby(p);}return;}if(d.mode==='ffa'){const id=p.id;system.runTimeout(()=>{const pl=getPlayers().find(x=>x.id===id);if(pl){const a=db.settings.arenas.FFA||{x:0,y:101,z:0};try{pl.teleport(a,{dimension:world.getDimension('overworld')});}catch{}giveKit(pl,'Sword');}},20);}save();}
function registerCommands(){system.beforeEvents.startup.subscribe(ev=>{const reg=ev.customCommandRegistry;const commands=['help','staff','stats','duel','ffa','lobby','kit','leaderboard','tournament','admin','menu'];for(const name of commands){const def={name:`flypvp:${name}`,description:`FlyPvP ${name} command`,permissionLevel:CommandPermissionLevel.Any};try{reg.registerCommand(def,(origin)=>{const p=origin.sourceEntity;if(!p||p.typeId!=='minecraft:player')return {status:1,message:'Run this command as a player.'};system.run(()=>{switch(name){case'help':tell(p,'Commands: /flypvp:menu, staff, stats, duel, ffa, lobby, kit, leaderboard, tournament, admin');break;case'staff':staffMenu(p);break;case'stats':statsMenu(p);break;case'duel':duelMenu(p);break;case'ffa':ffaMenu(p);break;case'lobby':lobby(p);break;case'kit':kitMenu(p);break;case'leaderboard':leaderMenu(p);break;case'tournament':tournamentMenu(p);break;case'admin':adminMenu(p);break;case'menu':openMain(p);break;}});return {status:0,message:'FlyPvP command accepted.'};});}catch(e){log(`Could not register ${name}: ${e}`);}}});}
load();registerCommands();
world.afterEvents.playerSpawn.subscribe(ev=>{const p=ev.player;pdata(p);if(ev.initialSpawn){tell(p,'Welcome to §cFlyPvP§r! Use §e/flypvp:menu§r to open the server menu.');}save();});
world.afterEvents.entityDie.subscribe(ev=>{if(ev.deadEntity?.typeId==='minecraft:player'){const p=getPlayers().find(x=>x.id===ev.deadEntity.id);const killer=ev.damageSource?.damagingEntity;if(p)handleDeath(p,killer);if(killer?.typeId==='minecraft:player'){const d=pdata(killer);d.stats.kills++;if(d.mode==='ffa')d.stats.ffaKills++;save();}}});

system.runInterval(()=>{try{matchmake();for(const p of getPlayers()){const d=pdata(p);if(d.scoreboardOff||!db.settings.scoreboard)continue;const s=d.stats;const values={player:p.name,rank:d.tier,elo:s.rating||0,kills:s.kills||0,deaths:s.deaths||0,wins:s.duelWins||0,losses:s.duelLosses||0,kd:((s.kills||0)/Math.max(1,s.deaths||0)).toFixed(2),kit:d.activeKit||d.lastKit||'—',opponent:db.matches[p.id]?.opponent||'—',online_players:getPlayers().length,timer:'',streak:s.streak||0,ffa_kills:s.ffaKills||0,mode:d.mode||'lobby'};const template=Array.isArray(db.settings.scoreboardLines)?db.settings.scoreboardLines:['§cFLYPVP','{player}','{mode}','{rank}','{elo}'];const lines=template.slice(0,10).map(line=>String(line).replace(/\{([a-z_]+)\}/gi,(all,key)=>String(values[key.toLowerCase()]??'')));p.onScreenDisplay.setActionBar(lines.join(' §8| '));}}catch(e){}} ,100);


// -----------------------------------------------------------------------------
// FlyPvP expansion systems (local-world implementation)
// -----------------------------------------------------------------------------
const FLYPVP_BUILD_VERSION_OLD = '1.1.0';
const TIER_TESTS = {
  enabled: true,
  minimumWins: 3,
  tiers: [
    {name:'Rookie', color:'§7', rating:0, testWins:0, reward:'Rookie'},
    {name:'Bronze', color:'§6', rating:100, testWins:2, reward:'Bronze'},
    {name:'Silver', color:'§f', rating:250, testWins:3, reward:'Silver'},
    {name:'Gold', color:'§e', rating:450, testWins:4, reward:'Gold'},
    {name:'Diamond', color:'§b', rating:700, testWins:5, reward:'Diamond'},
    {name:'Netherite', color:'§5', rating:1000, testWins:6, reward:'Netherite'}
  ]
};
if (!db.settings.tierTests) db.settings.tierTests = JSON.parse(JSON.stringify(TIER_TESTS));
if (!db.settings.podiums) db.settings.podiums = {};
if (!db.settings.npcs) db.settings.npcs = {enabled:true};
if (!db.settings.cosmetics) db.settings.cosmetics = {enabled:true};
if (!db.tierTestRecords) db.tierTestRecords = {};
if (!db.podiumEntities) db.podiumEntities = {};
if (!db.tournamentHistory) db.tournamentHistory = [];
if (!db.settings.generatedAreas) db.settings.generatedAreas = {};
if (!db.settings.arenaDimensions) db.settings.arenaDimensions = {};
for (const [id,d] of Object.entries(db.players)) {
  d.stats = Object.assign({kills:0,deaths:0,duelWins:0,duelLosses:0,ffaKills:0,ffaDeaths:0,tournamentWins:0,rankedWins:0,rankedLosses:0,rating:0,streak:0}, d.stats||{});
  d.layouts = d.layouts || {};
  d.testWins = d.testWins || 0;
  d.testAttempts = d.testAttempts || 0;
  d.mode = d.mode || 'lobby';
}
save();

const KIT_NAMES = Object.keys(KITS);
const BLOCK_PALETTE = {
  snow:'minecraft:snow_block', path:'minecraft:packed_ice', ice:'minecraft:blue_ice',
  red:'minecraft:red_concrete', green:'minecraft:green_concrete', blue:'minecraft:blue_concrete', black:'minecraft:black_concrete',
  gold:'minecraft:gold_block', white:'minecraft:white_concrete', wood:'minecraft:spruce_planks',
  log:'minecraft:spruce_log', leaves:'minecraft:spruce_leaves', glass:'minecraft:light_blue_stained_glass',
  lantern:'minecraft:lantern', candy:'flypvp:candy_cane', presentR:'flypvp:present_red',
  presentG:'flypvp:present_green', ginger:'flypvp:gingerbread', crystal:'flypvp:ice_crystal', lights:'flypvp:christmas_lights'
};
function safeBlock(dim, pos, type, overwrite=false) {
  try {
    const b = dim.getBlock(pos);
    if (!b) return false;
    if (!overwrite && !b.isAir && !b.isLiquid) return false;
    b.setType(type);
    return true;
  } catch { return false; }
}
function runBlockJob(player, label, tasks, onDone) {
  let i=0, skipped=0;
  const job=system.runInterval(()=>{
    let n=0;
    while(n++<48 && i<tasks.length) {
      const t=tasks[i++];
      if(!safeBlock(t.dim,t.pos,t.type,!!t.overwrite)) skipped++;
    }
    if(i>=tasks.length) {
      system.clearRun(job);
      if(onDone) onDone();
      if(player) tell(player, `${label} finished. ${tasks.length-skipped} blocks placed; ${skipped} existing/invalid blocks left untouched.`);
    }
  },1);
}
function addTask(tasks,dim,x,y,z,type,overwrite=false) {
  tasks.push({dim,pos:{x:Math.floor(x),y:Math.floor(y),z:Math.floor(z)},type,overwrite});
}
function generateLobby(player) {
  const dim=player.dimension, x=Math.floor(player.location.x), y=Math.floor(player.location.y)-1, z=Math.floor(player.location.z);
  const tasks=[];
  // Main snow plaza and four radial paths.
  for(let dx=-25;dx<=25;dx++) for(let dz=-20;dz<=20;dz++) {
    const isPath=(Math.abs(dx)<=2 || Math.abs(dz)<=2);
    addTask(tasks,dim,x+dx,y,z+dz,isPath?BLOCK_PALETTE.path:BLOCK_PALETTE.snow);
  }
  // Christmas tree, tiered with ornaments and star.
  for(let level=0;level<11;level++) {
    const radius=5-Math.floor(level/2);
    for(let dx=-radius;dx<=radius;dx++) for(let dz=-radius;dz<=radius;dz++)
      if(Math.abs(dx)+Math.abs(dz)<=radius+2) addTask(tasks,dim,x+dx,y+level+1,z+dz,level%3===0?BLOCK_PALETTE.leaves:BLOCK_PALETTE.green);
  }
  for(let h=0;h<4;h++) addTask(tasks,dim,x,y+h+1,z,BLOCK_PALETTE.log);
  addTask(tasks,dim,x,y+12,z,BLOCK_PALETTE.gold);
  for(const [ox,oz,c] of [[4,0,BLOCK_PALETTE.red],[-4,0,BLOCK_PALETTE.gold],[0,4,BLOCK_PALETTE.white],[0,-4,BLOCK_PALETTE.red],[3,3,BLOCK_PALETTE.white],[-3,-3,BLOCK_PALETTE.red]]) {
    addTask(tasks,dim,x+ox,y+4,z+oz,c);
  }
  // Four small village buildings around the plaza, with roofs, floors and door gaps.
  const houses=[[-16,-12,BLOCK_PALETTE.red],[16,-12,BLOCK_PALETTE.green],[-16,12,BLOCK_PALETTE.green],[16,12,BLOCK_PALETTE.red]];
  for(const [hx,hz,wall] of houses) {
    for(let dx=0;dx<9;dx++) for(let dz=0;dz<7;dz++) {
      const edge=dx===0||dx===8||dz===0||dz===6;
      if(edge) for(let h=1;h<=4;h++) {
        if(!(dx===4&&dz===0&&h<=2)) addTask(tasks,dim,x+hx+dx-4,y+h,z+hz+dz-3,wall);
      }
      addTask(tasks,dim,x+hx+dx-4,y+5,z+hz+dz-3, hRoof(dx,dz));
    }
    addTask(tasks,dim,x+hx,y+1,z+hz-3,BLOCK_PALETTE.lantern);
    addTask(tasks,dim,x+hx+2,y+1,z+hz-3,BLOCK_PALETTE.presentR);
  }
  // Candy-cane corner markers and gift displays.
  for(const [cx,cz] of [[-22,-17],[22,-17],[-22,17],[22,17]]) {
    for(let h=1;h<=5;h++) addTask(tasks,dim,x+cx,y+h,z+cz,h%2?BLOCK_PALETTE.red:BLOCK_PALETTE.white);
    addTask(tasks,dim,x+cx+1,y+1,z+cz,BLOCK_PALETTE.presentG);
    addTask(tasks,dim,x+cx-1,y+1,z+cz,BLOCK_PALETTE.presentR);
  }
  // Frozen pond and a low-profile ice bridge (no flowing water).
  for(let dx=9;dx<=17;dx++) for(let dz=-9;dz<=-3;dz++) {
    const edge=dx===9||dx===17||dz===-9||dz===-3;
    addTask(tasks,dim,x+dx,y,z+dz,edge?BLOCK_PALETTE.snow:BLOCK_PALETTE.ice);
  }
  for(let dx=11;dx<=15;dx++) addTask(tasks,dim,x+dx,y+1,z-6,BLOCK_PALETTE.glass);
  for(let dx=9;dx<=17;dx++) {addTask(tasks,dim,x+dx,y+1,z-10,BLOCK_PALETTE.lights);}
  // Two ice fountains with layered basins and lantern caps.
  for(const [fx,fz] of [[-12,-12],[12,12]]) {
    for(let dx=-2;dx<=2;dx++) for(let dz=-2;dz<=2;dz++) if(Math.abs(dx)===2||Math.abs(dz)===2)addTask(tasks,dim,x+fx+dx,y+1,z+fz+dz,BLOCK_PALETTE.ice);
    for(let h=1;h<=4;h++) addTask(tasks,dim,x+fx,y+h,z+fz,BLOCK_PALETTE.crystal);
    addTask(tasks,dim,x+fx,y+5,z+fz,BLOCK_PALETTE.lantern);
  }
  // Snowmen and reindeer silhouettes made from vanilla blocks.
  for(const [sx,sz] of [[-20,0],[20,0],[-8,18],[8,-18]]) {
    addTask(tasks,dim,x+sx,y+1,z+sz,'minecraft:snow_block');
    addTask(tasks,dim,x+sx,y+2,z+sz,'minecraft:snow_block');
    addTask(tasks,dim,x+sx,y+3,z+sz,'minecraft:carved_pumpkin');
  }
  for(const [rx,rz] of [[-19,-8],[19,8]]) {
    addTask(tasks,dim,x+rx,y+1,z+rz,'minecraft:spruce_log');
    addTask(tasks,dim,x+rx+1,y+1,z+rz,'minecraft:spruce_log');
    addTask(tasks,dim,x+rx+2,y+1,z+rz,'minecraft:spruce_log');
    addTask(tasks,dim,x+rx+2,y+2,z+rz,'minecraft:gold_block');
    addTask(tasks,dim,x+rx,y+2,z+rz-1,'minecraft:spruce_fence');
    addTask(tasks,dim,x+rx,y+3,z+rz-1,'minecraft:spruce_fence');
  }
  // Santa's workshop: wider red-and-green building with a gift counter.
  for(let dx=0;dx<13;dx++) for(let dz=0;dz<9;dz++) {
    const edge=dx===0||dx===12||dz===0||dz===8;
    if(edge) for(let h=1;h<=5;h++) if(!(dx===6&&dz===0&&h<=2)) addTask(tasks,dim,x-6+dx,y+h,z-22+dz,BLOCK_PALETTE.red);
    addTask(tasks,dim,x-6+dx,y+6,z-22+dz,(dx+dz)%2?BLOCK_PALETTE.green:BLOCK_PALETTE.red);
  }
  for(let dx=2;dx<=10;dx+=2) addTask(tasks,dim,x-6+dx,y+1,z-22,BLOCK_PALETTE.presentR);
  addTask(tasks,dim,x,y+2,z-22,BLOCK_PALETTE.lantern);
  // Christmas lights run along the central approach.
  for(let dx=-18;dx<=18;dx+=2) addTask(tasks,dim,x+dx,y+4,z-2,BLOCK_PALETTE.lights);
  db.settings.lobby={x,y:y+1,z,dimension:dim.id};
  db.settings.generatedAreas.lobby={done:false,origin:{x,y,z},dimension:dim.id,version:FLYPVP_BUILD_VERSION};
  save();
  runBlockJob(player,'Christmas lobby',tasks,()=>{
    db.settings.generatedAreas.lobby.done=true; save();
    spawnLobbyStations(dim,{x,y:y+1,z});
  });
}
function hRoof(dx,dz){return ((dx+dz)%2===0)?BLOCK_PALETTE.wood:BLOCK_PALETTE.red;}
function generateArenas(player) {
  const dim=player.dimension, ox=Math.floor(player.location.x)+45, y=Math.floor(player.location.y)-1, oz=Math.floor(player.location.z);
  const tasks=[], arenaMap={};
  KIT_NAMES.forEach((kit,index)=>{
    const col=index%4,row=Math.floor(index/4), cx=ox+col*24, cz=oz+row*24;
    // 15x15 themed floor, border and corner pillars.
    for(let dx=-7;dx<=7;dx++) for(let dz=-7;dz<=7;dz++) {
      const edge=Math.abs(dx)===7||Math.abs(dz)===7;
      addTask(tasks,dim,cx+dx,y,cz+dz,edge?BLOCK_PALETTE.black:(index%2?BLOCK_PALETTE.ice:BLOCK_PALETTE.path));
    }
    for(let dx=-7;dx<=7;dx++) for(let dz=-7;dz<=7;dz++) {
      if(Math.abs(dx)===7||Math.abs(dz)===7) addTask(tasks,dim,cx+dx,y+1,cz+dz,index%2?BLOCK_PALETTE.blue:BLOCK_PALETTE.red);
    }
    for(const [dx,dz] of [[-7,-7],[7,-7],[-7,7],[7,7]]) {
      for(let h=1;h<=4;h++) addTask(tasks,dim,cx+dx,y+h,cz+dz,BLOCK_PALETTE.gold);
    }
    // Decorative central emblem and spawn pads.
    addTask(tasks,dim,cx,y+1,cz,BLOCK_PALETTE.gold);
    addTask(tasks,dim,cx-3,y+1,cz,BLOCK_PALETTE.green);
    addTask(tasks,dim,cx+3,y+1,cz,BLOCK_PALETTE.red);
    arenaMap[kit]={a:{x:cx-4,y:y+2,z:cz},b:{x:cx+4,y:y+2,z:cz},dimension:dim.id,center:{x:cx,y:y+1,z:cz}};
  });
  // Shared FFA free-build arena, distinct from kit duel pads.
  const ffaX=ox+108, ffaZ=oz;
  for(let dx=-12;dx<=12;dx++) for(let dz=-12;dz<=12;dz++) addTask(tasks,dim,ffaX+dx,y,ffaZ+dz,(Math.abs(dx)===12||Math.abs(dz)===12)?BLOCK_PALETTE.red:BLOCK_PALETTE.snow);
  arenaMap.FFA={x:ffaX,y:y+2,z:ffaZ,dimension:dim.id};
  db.settings.arenas=Object.assign(db.settings.arenas,arenaMap);
  db.settings.generatedAreas.arenas={done:false,origin:{x:ox,y,z:oz},dimension:dim.id,version:FLYPVP_BUILD_VERSION};
  save();
  runBlockJob(player,'11 kit arenas',tasks,()=>{db.settings.generatedAreas.arenas.done=true;save();});
}
function spawnLobbyStations(dim,origin) {
  if(!db.settings.npcs.enabled) return;
  const stations=[
    ['DUELS',-10,0,'duels'],['FREE FOR ALL',-5,0,'ffa'],['TOURNAMENT',0,-10,'tournament'],
    ['RANKED',5,0,'ranked'],['KITS',10,0,'kits'],['LEADERBOARD',0,10,'leaderboard'],
    ['COSMETICS',-10,10,'cosmetics'],['STATISTICS',10,10,'stats'],['§cKIT EDITOR',0,-6,'kiteditor']
  ];
  for(const [name,dx,dz,action] of stations) {
    try {
      const loc={x:origin.x+dx,y:origin.y,z:origin.z+dz};
      const e=dim.spawnEntity('minecraft:armor_stand',{x:loc.x+0.5,y:loc.y,z:loc.z+0.5});
      e.nameTag=`§c✦ §f${name} §c✦`; e.addTag('flypvp_station'); e.addTag(`flypvp_action_${action}`);
      e.setDynamicProperty('flypvp:station',action);
    } catch {}
  }
}
function tierIndex(name){return db.settings.tierTests.tiers.findIndex(t=>t.name===name);}
function currentTierData(p){const d=pdata(p);return db.settings.tierTests.tiers.find(t=>t.name===d.tier)||db.settings.tierTests.tiers[0];}
function legacy_tierTestMenu_2(p) {
  const d=pdata(p), t=currentTierData(p), rec=db.tierTestRecords[p.id]||{wins:0,attempts:0,history:[]};
  const f=new ActionFormData().title('§bTier Tests').body(`Current tier: ${t.color}${t.name}\nTest wins: ${rec.wins||0}\nAttempts: ${rec.attempts||0}\nNext tier: ${db.settings.tierTests.tiers[Math.min(tierIndex(d.tier)+1,db.settings.tierTests.tiers.length-1)]?.name||'MAX'}\n\nTier tests are recorded in this world. A staff member must validate the test result.`);
  f.button('Challenge a player for a test').button('View test history').button('Back');
  form(p,()=>f).then(r=>{
    if(r.canceled)return;
    if(r.selection===0) playerPicker(p,'tier_test');
    else if(r.selection===1) tell(p,(rec.history||[]).slice(-8).map(x=>`${x.result} vs ${x.opponent} (${x.when})`).join('\n')||'No tier test history.');
    else openMain(p);
  });
}
function startTierTest(challenger,target) {
  if(!admin(challenger) && challenger.id===target.id) return;
  if(inMatch(challenger)||inMatch(target)) return tell(challenger,'A player is already in a match.');
  const kit='Sword';
  const idx=Math.max(0,tierIndex(pdata(target).tier));
  const arena=db.settings.arenas[kit]||{a:{x:0,y:101,z:0},b:{x:8,y:101,z:0}};
  const id=`test|${challenger.id}|${target.id}|${system.currentTick}`;
  db.matches[challenger.id]={id,opponent:target.id,kit,mode:'tier_test',started:system.currentTick,testFor:target.id};
  db.matches[target.id]={id,opponent:challenger.id,kit,mode:'tier_test',started:system.currentTick,testFor:target.id};
  pdata(challenger).mode='tier_test';pdata(target).mode='tier_test';save();
  try{challenger.teleport(arena.a,{dimension:world.getDimension('overworld')});target.teleport(arena.b,{dimension:world.getDimension('overworld')});}catch{}
  giveKit(challenger,kit);giveKit(target,kit);
  tell(challenger,`Tier test match started against ${target.name}.`);tell(target,`Tier test match started. Win to record a test victory.`);
}
function recordTierTest(winner,loser) {
  const targetId=db.matches[winner.id]?.testFor;
  const target=getPlayers().find(p=>p.id===targetId);
  const rec=db.tierTestRecords[targetId]||(db.tierTestRecords[targetId]={wins:0,attempts:0,history:[]});
  rec.attempts++;
  const won=winner.id===targetId;
  if(won) rec.wins++;
  rec.history.push({result:won?'PASS':'LOSS',opponent:loser.name,when:new Date().toISOString()});
  const tiers=db.settings.tierTests.tiers;
  const idx=tierIndex(target?pdata(target).tier:(db.players[targetId]?.tier||'Rookie'));
  if(won && target) {
    const next=tiers[Math.min(idx+1,tiers.length-1)];
    const need=next?.testWins||99;
    if(next && rec.wins>=need) {
      pdata(target).tier=next.name;
      pdata(target).stats.highestTier=next.name;
      pdata(target).stats.rating=Math.max(pdata(target).stats.rating,next.rating);
      tell(target,`§aTier promoted: ${next.color}${next.name}`);
    }
  }
  save();
}
const _flypvpFinishMatch = finishMatch;
finishMatch = function(winner,loser,reason='defeat') {
  const m=db.matches[winner.id];
  if(m?.mode==='tier_test') {
    recordTierTest(winner,loser);
    delete db.matches[winner.id];delete db.matches[loser.id];
    pdata(winner).mode='lobby';pdata(loser).mode='lobby';
    save();tell(winner,'Tier test result recorded.');tell(loser,'Tier test ended.');
    lobby(winner);lobby(loser);return;
  }
  return _flypvpFinishMatch(winner,loser,reason);
};
function playerPicker(p,kind) {
  const others=getPlayers().filter(x=>x.id!==p.id && !inMatch(x));
  if(!others.length)return tell(p,'No eligible players are online.');
  const f=new ActionFormData().title(kind==='tier_test'?'Choose tier test opponent':'Select player');
  for(const x of others)f.button(x.name);
  form(p,()=>f).then(r=>{
    if(r.canceled)return;const target=others[r.selection];if(!target)return;
    if(kind==='tier_test') startTierTest(p,target); else if(kind==='duel') kitPicker(p,target);
  });
}
function kitEditorMenu(p) {
  const names=Object.keys(KITS), f=new ActionFormData().title('§cKIT EDITOR').body('Choose a kit to customize your item order. You can rearrange only the canonical items; no extra items can be added.');
  names.forEach(n=>f.button(n));
  form(p,()=>f).then(r=>{if(r.canceled)return;const kit=names[r.selection];if(!kit)return;editKitLayout(p,kit);});
}
function legacy_editKitLayout_1(p,kitName) {
  const base=KITS[kitName].items.map(x=>x[0]);
  const d=pdata(p), saved=d.layouts[kitName]||base.slice();
  const options=base.map((id,i)=>`${i+1}. ${id.replace('minecraft:','')}`);
  const f=new ModalFormData().title(`${kitName} layout`).dropdown('Move item from slot',options).dropdown('Move item to slot',options);
  f.show(p).then(r=>{
    if(r.canceled)return;
    const a=Number(r.formValues[0]),b=Number(r.formValues[1]);
    const order=saved.slice();
    while(order.length<base.length)order.push(base[order.length]);
    if(Number.isInteger(a)&&Number.isInteger(b)&&order[a]&&order[b]){const tmp=order[a];order[a]=order[b];order[b]=tmp;}
    d.layouts[kitName]=order;save();
    tell(p,`Saved ${kitName} item order. Choose the kit again to make another swap.`);
    editKitLayout(p,kitName);
  });
}
const _flypvpGiveKit = giveKit;
giveKit = function(p,name) {
  _flypvpGiveKit(p,name);
  try {
    const order=pdata(p).layouts?.[name];
    if(!order?.length)return;
    const inv=p.getComponent('minecraft:inventory')?.container;
    const kit=KITS[name];if(!inv||!kit)return;
    const items=kit.items.map(([id,count])=>({id,count}));
    const used=new Set();
    const sorted=order.map(id=>items.find(x=>x.id===id)).filter(Boolean);
    for(const it of items)if(!sorted.includes(it))sorted.push(it);
    inv.clearAll();
    sorted.forEach(it=>{try{inv.addItem(new ItemStack(it.id,it.count));}catch{}});
  } catch(e){tell(p,`Could not apply saved layout: ${e}`);}
};
function podiumRefresh(dim,origin,kind) {
  const tag=`flypvp_podium_${kind}`;
  try{for(const e of dim.getEntities({tags:[tag]}))e.remove();}catch{}
  const entries=Object.entries(db.players).map(([id,d])=>({id,name:d.name||'Unknown',stats:d.stats||{},tier:d.tier||'Rookie'}));
  let sorted=[];
  if(kind==='duels') sorted=entries.sort((a,b)=>(b.stats.duelWins||0)-(a.stats.duelWins||0));
  if(kind==='ffa') sorted=entries.sort((a,b)=>(b.stats.ffaKills||0)-(a.stats.ffaKills||0));
  if(kind==='ranked') sorted=entries.sort((a,b)=>tierIndex(b.tier)-tierIndex(a.tier)||(b.stats.rating||0)-(a.stats.rating||0));
  const medals=[['§6GOLD','minecraft:gold_block'],['§fSILVER','minecraft:iron_block'],['§cBRONZE','minecraft:copper_block']];
  sorted=sorted.filter(x=>kind==='duels'?(x.stats.duelWins||0)>0:kind==='ffa'?(x.stats.ffaKills||0)>0:!!x.tier).slice(0,3);
  const dimId=dim.id;
  medals.forEach(([medal,block],i)=>{
    const x=origin.x+(i-1)*4,z=origin.z, height=[3,2,1][i];
    try {
      for(let h=0;h<height;h++)for(let dx=-1;dx<=1;dx++)for(let dz=-1;dz<=1;dz++)dim.getBlock({x:x+dx,y:origin.y+h,z:z+dz}).setType(block);
      const rec=sorted[i];
      const stand=dim.spawnEntity('minecraft:armor_stand',{x:x+0.5,y:origin.y+height,z:z+0.5});
      stand.nameTag=rec?`${medal} #${i+1}\n§f${rec.name}\n§b${kind==='ranked'?rec.tier:kind==='duels'?rec.stats.duelWins+' wins':rec.stats.ffaKills+' kills'}`:`${medal} #${i+1}\n§7Awaiting player`;
      stand.nameTagVisible=true;stand.addTag(tag);stand.addTag('flypvp_podium_display');
    }catch{}
  });
  db.settings.podiums[kind]={x:origin.x,y:origin.y,z:origin.z,dimension:dimId};save();
}
function refreshAllPodiums() {
  const cfg=db.settings.podiums||{};
  for(const [kind,pos] of Object.entries(cfg)) {
    try{const dim=world.getDimension(pos.dimension||'overworld');podiumRefresh(dim,pos,kind);}catch{}
  }
}
function legacy_cosmeticsMenu_2(p) {
  const d=pdata(p), unlocked=d.cosmetics||[];
  const names=['Snowfall','Ember trail','Victory sparkle'];
  const f=new ActionFormData().title('§dCosmetics').body(`Unlocked: ${unlocked.join(', ')||'None'}\nCosmetics are visual-only.`);
  names.forEach(n=>f.button(`${unlocked.includes(n)?'§a✓ ':'§7'}${n}`));
  f.button('Back');
  form(p,()=>f).then(r=>{
    if(r.canceled)return;
    if(r.selection===3)return openMain(p);
    const name=names[r.selection];if(!name)return;
    if(!unlocked.includes(name)){unlocked.push(name);save();tell(p,`${name} unlocked as a local cosmetic preview.`);}
    else {d.activeCosmetic=d.activeCosmetic===name?'':name;save();tell(p,`Active cosmetic: ${d.activeCosmetic||'none'}`);}
  });
}
function tournamentMenu(p) {
  const t=db.tournament;
  const body=t?`${t.name}\nStatus: ${t.status}\nPlayers: ${t.players.length}/${t.limit}\nBracket: ${(t.bracket||[]).map((m,i)=>`R${m.round} M${i+1}: ${m.aName||'TBD'} vs ${m.bName||'BYE'} ${m.winnerName?'→ '+m.winnerName:''}`).join('\n')}`:'No active tournament.';
  const f=new ActionFormData().title('§6Tournaments').body(body).button('Register').button('View bracket').button('Back');
  form(p,()=>f).then(r=>{
    if(r.canceled)return;
    if(r.selection===0){if(!t)return tell(p,'No active tournament.');if(t.status!=='registration')return tell(p,'Registration is closed.');if(t.players.includes(p.id))return tell(p,'Already registered.');if(t.players.length>=t.limit)return tell(p,'Tournament is full.');t.players.push(p.id);save();tell(p,'Registered for tournament.');}
    else if(r.selection===1)tell(p,body);else openMain(p);
  });
}
function startTournament(p) {
  if(!admin(p))return tell(p,'Admin permission required.');
  const t=db.tournament;if(!t||t.players.length<2)return tell(p,'Tournament needs at least two registered players.');
  const ids=t.players.slice();t.status='running';t.round=1;t.bracket=[];
  for(let i=0;i<ids.length;i+=2){
    const a=db.players[ids[i]],b=db.players[ids[i+1]];
    t.bracket.push({round:1,a:ids[i],b:ids[i+1]||null,aName:a?.name||'Player',bName:b?.name||'BYE',winner:ids[i+1]?null:ids[i],winnerName:ids[i+1]?null:a?.name||'Player'});
  }
  save();tell(p,'Tournament bracket created. Admins can advance winners after each duel using the bracket controls.');
}
function tournamentAdvance(p,matchIndex,winnerId) {
  if(!admin(p))return tell(p,'Admin permission required.');
  const t=db.tournament;if(!t?.bracket?.[matchIndex])return tell(p,'Invalid bracket match.');
  const m=t.bracket[matchIndex];if(winnerId!==m.a&&winnerId!==m.b)return tell(p,'Winner must be one of the assigned players.');
  m.winner=winnerId;m.winnerName=db.players[winnerId]?.name||winnerId;
  const round=t.round||1, roundMatches=t.bracket.filter(x=>x.round===round);
  if(roundMatches.every(x=>x.winner)) {
    const winners=roundMatches.map(x=>x.winner);
    if(winners.length===1){t.status='complete';const d=db.players[winners[0]];if(d){d.stats.tournamentWins=(d.stats.tournamentWins||0)+1;}db.tournamentHistory.push({name:t.name,winner:winners[0],at:new Date().toISOString()});}
    else {t.round=round+1;for(let i=0;i<winners.length;i+=2){const a=winners[i],b=winners[i+1];t.bracket.push({round:t.round,a,b,aName:db.players[a]?.name||a,bName:db.players[b]?.name||'BYE',winner:b?null:a,winnerName:b?null:(db.players[a]?.name||a)});}}
  }
  save();tell(p,'Tournament bracket updated.');
}
function legacy_adminExpansionMenu_1(p) {
  if(!admin(p))return tell(p,'Admin permission required.');
  const f=new ActionFormData().title('§cFlyPvP Admin').body('World-local management. Changes are saved to this world.')
   .button('Set lobby here').button('Generate Christmas lobby').button('Generate 11 arenas')
   .button('Refresh podiums').button('Set podium locations here').button('Tier test settings')
   .button('Start tournament bracket').button('Advance tournament match').button('Manage NPC stations').button('Diagnostics').button('Back');
  form(p,()=>f).then(r=>{
    if(r.canceled)return;
    if(r.selection===0){db.settings.lobby={x:Math.floor(p.location.x),y:Math.floor(p.location.y),z:Math.floor(p.location.z),dimension:p.dimension.id};save();tell(p,'Lobby location saved.');}
    if(r.selection===1)generateLobby(p);
    if(r.selection===2)generateArenas(p);
    if(r.selection===3){refreshAllPodiums();tell(p,'Podiums refreshed.');}
    if(r.selection===4){
      const pos={x:Math.floor(p.location.x),y:Math.floor(p.location.y)-1,z:Math.floor(p.location.z),dimension:p.dimension.id};
      podiumRefresh(p.dimension,pos,'duels');podiumRefresh(p.dimension,{...pos,z:pos.z+8},'ffa');podiumRefresh(p.dimension,{...pos,z:pos.z-8},'ranked');
    }
    if(r.selection===5)tierSettingsMenu(p);
    if(r.selection===6)startTournament(p);
    if(r.selection===7)tournamentAdvanceMenu(p);
    if(r.selection===8)tell(p,'Station markers use armor stands; if your Bedrock build does not raise entity-interaction events for armor stands, use /flypvp:menu instead. Offline player skins are not rendered.');
    if(r.selection===9)tell(p,`Version ${FLYPVP_BUILD_VERSION}\nPlayers: ${getPlayers().length}\nRecords: ${Object.keys(db.players).length}\nRanked queue: ${db.queues.ranked.length}\nDatabase bytes: ${world.getDynamicPropertyTotalByteCount()}`);
    if(r.selection===10)openMain(p);
  });
}
function legacy_tierSettingsMenu_1(p) {
  if(!admin(p))return tell(p,'Admin permission required.');
  const tiers=db.settings.tierTests.tiers;
  const f=new ActionFormData().title('Tier Test Configuration').body('The same tier list drives ranked display and the highest-ranked podium.');
  tiers.forEach((t,i)=>f.button(`${i+1}. ${t.name} — ${t.rating} rating / ${t.testWins} test wins`));
  f.button('Back');
  form(p,()=>f).then(r=>{
    if(r.canceled)return;
    if(r.selection===tiers.length)return adminExpansionMenu(p);
    const t=tiers[r.selection];if(!t)return;
    new ModalFormData().title(`Edit ${t.name}`).textField('Tier name',t.name).textField('Color code',t.color).slider('Minimum rating',0,3000,25,t.rating).slider('Required test wins',0,20,1,t.testWins)
    .show(p).then(v=>{if(v.canceled)return;t.name=String(v.formValues[0]||t.name).slice(0,24);t.color=String(v.formValues[1]||'§f').slice(0,4);t.rating=Number(v.formValues[2]||0);t.testWins=Number(v.formValues[3]||0);save();tell(p,'Tier updated.');tierSettingsMenu(p);});
  });
}
function routeStation(player,action) {
  switch(action){
    case'duels':duelMenu(player);break;case'ffa':ffaMenu(player);break;case'tournament':tournamentMenu(player);break;
    case'ranked':rankedMenu(player);break;case'kits':kitMenu(player);break;case'kiteditor':kitEditorMenu(player);break;
    case'leaderboard':leaderMenu(player);break;case'cosmetics':cosmeticsMenu(player);break;case'stats':statsMenu(player);break;
  }
}
try {
  world.afterEvents.playerInteractWithEntity.subscribe(ev=>{
    const e=ev.target, p=ev.player;
    if(!e||!p)return;
    let action;
    try{action=e.getDynamicProperty('flypvp:station');}catch{}
    if(!action)action=e.getTags().find(t=>t.startsWith('flypvp_action_'))?.slice('flypvp_action_'.length);
    if(action)system.run(()=>routeStation(p,action));
  });
} catch(e) { log(`Station interaction hook unavailable: ${e}`); }
function openMain(p) {
  const f=new ActionFormData().title('§c§lFLYPVP §f✦').body('§7Christmas PvP Practice\n§fChoose a game mode or feature.')
   .button('⚔ Duels').button('☠ Free For All').button('🏆 Tournaments').button('◆ Ranked Duels')
   .button('🎒 Kits & Kit Editor').button('§bTier Tests').button('📊 Statistics').button('🥇 Leaderboards')
   .button('✨ Cosmetics').button('⚙ Settings').button('❄ Return to Lobby').button('§cAdmin Panel').button('Staff Directory');
  form(p,()=>f).then(r=>{if(r.canceled)return;switch(r.selection){
    case 0:duelMenu(p);break;case 1:ffaMenu(p);break;case 2:tournamentMenu(p);break;case 3:rankedMenu(p);break;
    case 4:kitEditorMenu(p);break;case 5:tierTestMenu(p);break;case 6:statsMenu(p);break;case 7:leaderMenu(p);break;
    case 8:cosmeticsMenu(p);break;case 9:settingsMenu(p);break;case 10:lobby(p);break;case 11:adminExpansionMenu(p);break;case 12:staffMenu(p);break;
  }});
}
function adminMenu(p){adminExpansionMenu(p);}
system.runInterval(()=>{
  try {
    for(const p of getPlayers()) {
      const d=pdata(p);
      if(d.activeCosmetic && d.activeCosmetic!=='Champion title') {
        const particle=d.activeCosmetic==='Ember trail'?'minecraft:basic_flame_particle':'minecraft:basic_snowflake_particle';
        try{p.dimension.spawnParticle(particle,{x:p.location.x,y:p.location.y+0.2,z:p.location.z});}catch{}
      }
    }
  } catch {}
},20);
system.runInterval(()=>{try{refreshAllPodiums();}catch{}},1200);
system.runInterval(()=>{
  try {
    const t=db.tournament;
    if(t?.status==='running'&&t.bracket) {
      // Bye matches auto-advance without requiring an online player.
      t.bracket.forEach((m,i)=>{if(m.b===null&&!m.winner){m.winner=m.a;m.winnerName=m.aName;}});
      save();
    }
  }catch{}
},200);

// Shared official tier hierarchy: Tier Tests, ranked, and podiums all read this array.
updateTier = function(d) {
  const tiers=db.settings.tierTests.tiers;
  const eligible=tiers.filter(t=>(d.stats.rating||0)>=t.rating);
  const tier=eligible[eligible.length-1]||tiers[0];
  d.tier=tier.name;
  if(tiers.indexOf(tier)===tiers.length-1)d.stats.highestTier=tier.name;
};
db.tiers=db.settings.tierTests.tiers;
const _oldJoinRanked=joinRanked;
joinRanked=function(p){
  if(inMatch(p)||db.queues.ffa.includes(p.id))return tell(p,'Leave your current mode first.');
  if(db.queues.ranked.some(x=>(typeof x==='string'?x:x.id)===p.id))return tell(p,'Already queued.');
  db.queues.ranked.push({id:p.id,joinedAt:system.currentTick});
  pdata(p).mode='ranked_queue';save();tell(p,'Joined ranked queue. Search range expands as you wait.');matchmake();
};
matchmake=function(){
  const now=system.currentTick;
  const normalized=db.queues.ranked.map(q=>typeof q==='string'?{id:q,joinedAt:now}:q);
  db.queues.ranked=normalized.filter(q=>getPlayers().some(p=>p.id===q.id)&&!inMatch(getPlayers().find(p=>p.id===q.id)));
  for(let i=0;i<db.queues.ranked.length;i++){
    for(let j=i+1;j<db.queues.ranked.length;j++){
      const qa=db.queues.ranked[i],qb=db.queues.ranked[j];
      const a=getPlayers().find(p=>p.id===qa.id),b=getPlayers().find(p=>p.id===qb.id);
      if(!a||!b||a.id===b.id)continue;
      const da=pdata(a),dd=pdata(b);
      const waited=Math.min(now-qa.joinedAt,now-qb.joinedAt);
      const allowed=100+Math.floor(waited/200)*50;
      if(Math.abs(da.stats.rating-dd.stats.rating)<=allowed){
        db.queues.ranked=db.queues.ranked.filter(q=>q.id!==a.id&&q.id!==b.id);
        const allowedKits=db.settings.rankedKits.filter(k=>KITS[k]);
        startMatch(a,b,allowedKits[0]||'Sword','ranked');return;
      }
    }
  }
  save();
};
function tierTestMenu(p) {
  const d=pdata(p),tiers=db.settings.tierTests.tiers,idx=tierIndex(d.tier),next=tiers[Math.min(idx+1,tiers.length-1)];
  const rec=db.tierTestRecords[p.id]||{wins:0,attempts:0,history:[]};
  const f=new ActionFormData().title('§bTier Tests').body(`Current official tier: ${d.tier}\nTest wins: ${rec.wins||0}/${next?.testWins||0}\nAttempts: ${rec.attempts||0}\nNext tier: ${next?.name||'MAX'}\n\nChoose another player to start a test duel. A win records progress for the selected test player.`);
  f.button('Choose test opponent').button('View history').button('Back');
  form(p,()=>f).then(r=>{if(r.canceled)return;if(r.selection===0)playerPicker(p,'tier_test');else if(r.selection===1)tell(p,(rec.history||[]).slice(-10).map(x=>`${x.result} vs ${x.opponent} — ${x.when}`).join('\n')||'No tier tests yet.');else openMain(p);});
};

function tournamentAdvanceMenu(p){
  if(!admin(p))return tell(p,'Admin permission required.');
  const t=db.tournament;if(!t?.bracket?.length)return tell(p,'No active bracket.');
  const pending=t.bracket.map((m,i)=>({m,i})).filter(x=>x.m.round===t.round&&!x.m.winner);
  if(!pending.length)return tell(p,'No pending matches in the current round.');
  const f=new ActionFormData().title('Advance tournament');
  pending.forEach(({m,i})=>f.button(`Match ${i+1}: ${m.aName} vs ${m.bName}`));
  form(p,()=>f).then(r=>{
    if(r.canceled)return;const chosen=pending[r.selection];if(!chosen)return;
    const m=chosen.m;
    const options=[m.aName,m.bName].filter((n,i)=>i===0||m.b);
    const g=new ActionFormData().title('Select match winner').button(m.aName);
    if(m.b)g.button(m.bName);
    form(p,()=>g).then(v=>{
      if(v.canceled)return;
      const winnerId=v.selection===0?m.a:m.b;
      tournamentAdvance(p,chosen.i,winnerId);
    });
  });
}

// Queue helpers account for timestamped ranked queue records.
function rankedMenu(p){
  const d=pdata(p), queued=db.queues.ranked.some(q=>(typeof q==='string'?q:q.id)===p.id);
  const entry=db.queues.ranked.find(q=>(typeof q==='string'?q:q.id)===p.id);
  const waited=entry&&typeof entry==='object'?Math.floor((system.currentTick-entry.joinedAt)/20):0;
  const next=db.settings.tierTests.tiers[Math.min(tierIndex(d.tier)+1,db.settings.tierTests.tiers.length-1)];
  const f=new ActionFormData().title('§6Ranked Duels').body(`Tier: ${d.tier}\nRating: ${d.stats.rating}\nWins/Losses: ${d.stats.rankedWins}/${d.stats.rankedLosses}\nWin streak: ${d.stats.streak}\nNext tier: ${next?.name||'MAX'}\nQueue: ${queued?`Queued (${waited}s)`:'Not queued'}`);
  f.button('Join ranked queue').button('Leave ranked queue').button('Tier Tests').button('Back');
  form(p,()=>f).then(r=>{if(r.canceled)return;if(r.selection===0)joinRanked(p);else if(r.selection===1)leaveRanked(p);else if(r.selection===2)tierTestMenu(p);else openMain(p);});
}
function leaveRanked(p){
  db.queues.ranked=db.queues.ranked.filter(q=>(typeof q==='string'?q:q.id)!==p.id);
  pdata(p).mode='lobby';save();tell(p,'Left ranked queue.');
}
const _flypvpLobby=lobby;
lobby=function(p){
  db.queues.ranked=db.queues.ranked.filter(q=>(typeof q==='string'?q:q.id)!==p.id);
  return _flypvpLobby(p);
};
world.afterEvents.playerLeave.subscribe(ev=>{
  const id=ev.playerId;
  db.queues.ranked=db.queues.ranked.filter(q=>(typeof q==='string'?q:q.id)!==id);
  save();
});

lobby=function(p){
  db.queues.ffa=db.queues.ffa.filter(id=>id!==p.id);
  db.queues.ranked=db.queues.ranked.filter(q=>(typeof q==='string'?q:q.id)!==p.id);
  const l=db.settings.lobby||{x:0,y:100,z:0,dimension:'overworld'};
  const dim=(()=>{try{return world.getDimension(l.dimension||'overworld');}catch{return world.getDimension('overworld');}})();
  try{p.teleport({x:l.x,y:l.y,z:l.z},{dimension:dim});}catch{}
  pdata(p).mode='lobby';save();tell(p,'Returned to FlyPvP lobby.');
};


// -----------------------------------------------------------------------------
// FlyPvP 1.2.0 reliability and gameplay upgrade layer
// -----------------------------------------------------------------------------
const FLYPVP_BUILD_VERSION = '1.2.0';

// Kit loadouts are deliberately canonical: players may move these items, but
// cannot add items or alter the contents of a competitive kit.
const KIT_ARMOR = {
  MoneySMP:['minecraft:netherite_helmet','minecraft:netherite_chestplate','minecraft:netherite_leggings','minecraft:netherite_boots'],
  DiaSMP:['minecraft:diamond_helmet','minecraft:diamond_chestplate','minecraft:diamond_leggings','minecraft:diamond_boots'],
  SMP:['minecraft:iron_helmet','minecraft:iron_chestplate','minecraft:iron_leggings','minecraft:iron_boots'],
  Sword:['minecraft:diamond_helmet','minecraft:diamond_chestplate','minecraft:diamond_leggings','minecraft:diamond_boots'],
  Axe:['minecraft:diamond_helmet','minecraft:diamond_chestplate','minecraft:diamond_leggings','minecraft:diamond_boots'],
  Mace:['minecraft:netherite_helmet','minecraft:netherite_chestplate','minecraft:netherite_leggings','minecraft:netherite_boots'],
  'Spear Mace':['minecraft:diamond_helmet','minecraft:diamond_chestplate','minecraft:diamond_leggings','minecraft:diamond_boots'],
  Cart:['minecraft:netherite_helmet','minecraft:netherite_chestplate','minecraft:netherite_leggings','minecraft:netherite_boots'],
  UHC:['minecraft:iron_helmet','minecraft:iron_chestplate','minecraft:iron_leggings','minecraft:iron_boots'],
  NethPot:['minecraft:netherite_helmet','minecraft:netherite_chestplate','minecraft:netherite_leggings','minecraft:netherite_boots'],
  DiaPot:['minecraft:diamond_helmet','minecraft:diamond_chestplate','minecraft:diamond_leggings','minecraft:diamond_boots']
};
const KIT_ENCHANTS = {
  MoneySMP:{'minecraft:netherite_sword':{sharpness:3,unbreaking:3}},
  DiaSMP:{'minecraft:diamond_sword':{sharpness:2,unbreaking:2}},
  SMP:{'minecraft:iron_sword':{sharpness:2}},
  Sword:{'minecraft:diamond_sword':{sharpness:3,unbreaking:2}},
  Axe:{'minecraft:diamond_axe':{sharpness:2,unbreaking:2}},
  Mace:{'minecraft:mace':{density:2,unbreaking:2}},
  'Spear Mace':{'minecraft:mace':{density:1},'minecraft:trident':{impaling:3}},
  Cart:{'minecraft:netherite_sword':{sharpness:2}},
  UHC:{'minecraft:diamond_sword':{sharpness:2},'minecraft:bow':{power:2}},
  NethPot:{'minecraft:netherite_sword':{sharpness:3,unbreaking:3}},
  DiaPot:{'minecraft:diamond_sword':{sharpness:3,unbreaking:2}}
};
const EQUIP_SLOTS=[EquipmentSlot.Head,EquipmentSlot.Chest,EquipmentSlot.Legs,EquipmentSlot.Feet,EquipmentSlot.Offhand];
const SLOT_NAMES=['Head','Chest','Legs','Feet','Offhand'];
function itemWithEnchants(id,count,kitName){
  const stack=new ItemStack(id,count);
  const wanted=Object.assign({},KIT_ENCHANTS[kitName]?.[id]||{});
  if(/_(helmet|chestplate|leggings|boots)$/.test(id)){wanted.protection=2;wanted.unbreaking=2;}
  try {
    const component=stack.getComponent('minecraft:enchantable');
    if(component) for(const [name,level] of Object.entries(wanted)) {
      try { const enchant={type:new EnchantmentType(name.startsWith('minecraft:')?name:`minecraft:${name}`),level}; if(component.canAddEnchantment(enchant))component.addEnchantment(enchant); } catch {}
    }
  } catch {}
  return stack;
}
function applyKitArmor(player,kitName){
  try {
    const eq=player.getComponent('minecraft:equippable'); if(!eq)return;
    const saved=pdata(player).armorLayouts?.[kitName];
    const armor=(saved?.length===5?saved: [...(KIT_ARMOR[kitName]||[]),null]);
    for(let i=0;i<5;i++) {
      const id=armor[i];
      try { eq.setEquipment(EQUIP_SLOTS[i],id?new ItemStack(id,1):undefined); } catch {}
    }
  } catch(e){tell(player,`Armor could not be equipped on this game version: ${e}`);}
}
function giveKit(player,kitName){
  const kit=KITS[kitName]; if(!kit)return tell(player,'Unknown kit.');
  const inv=player.getComponent('minecraft:inventory')?.container; if(!inv)return tell(player,'Inventory unavailable.');
  const data=pdata(player); data.layouts=data.layouts||{}; data.armorLayouts=data.armorLayouts||{};
  try {
    inv.clearAll();
    const canonical=kit.items.map(([id,count])=>({id,count}));
    let order=data.layouts[kitName];
    if(!Array.isArray(order))order=canonical.map(x=>x.id);
    const ordered=order.map(id=>canonical.find(x=>x.id===id)).filter(Boolean);
    for(const item of canonical)if(!ordered.some(x=>x.id===item.id))ordered.push(item);
    ordered.slice(0,inv.size).forEach((item,index)=>{try{inv.setItem(index,itemWithEnchants(item.id,item.count,kitName));}catch(e){tell(player,`Skipped unsupported item ${item.id}.`);}});
    applyKitArmor(player,kitName);
    data.lastKit=kitName; data.activeKit=kitName; save();
    tell(player,`Loaded ${kitName}: ${canonical.length} canonical inventory stacks, armor and supported enchantments applied.`);
  } catch(e){tell(player,`Kit load failed safely: ${e}`);}
}

// Use the arena's configured dimension rather than silently teleporting every
// match to the Overworld. All generated arenas store their dimension identifier.
function startMatch(a,b,kit,mode){
  if(!a||!b||a.id===b.id)return tell(a,'Invalid match players.');
  if(inMatch(a)||inMatch(b))return tell(a,'One player is already in a match.');
  if(!KITS[kit])return tell(a,'That kit is not available.');
  const arena=db.settings.arenas[kit];
  if(!arena?.a||!arena?.b)return tell(a,`No arena configured for ${kit}. Ask an admin to generate or configure arenas.`);
  const dimId=arena.dimension||'overworld'; let dim;
  try{dim=world.getDimension(dimId);}catch{return tell(a,'Arena dimension is invalid.');}
  const id=`${mode}|${a.id}|${b.id}|${system.currentTick}`;
  db.matches[a.id]={id,opponent:b.id,kit,mode,started:system.currentTick,dimension:dimId};
  db.matches[b.id]={id,opponent:a.id,kit,mode,started:system.currentTick,dimension:dimId};
  pdata(a).mode=mode;pdata(b).mode=mode;save();
  try{a.teleport(arena.a,{dimension:dim});b.teleport(arena.b,{dimension:dim});}
  catch(e){delete db.matches[a.id];delete db.matches[b.id];pdata(a).mode='lobby';pdata(b).mode='lobby';save();return tell(a,`Match teleport failed: ${e}`);}
  giveKit(a,kit);giveKit(b,kit);
  tell(a,`§e3...`);tell(b,`§e3...`);
  system.runTimeout(()=>{if(db.matches[a.id]?.id!==id||db.matches[b.id]?.id!==id)return; tell(a,'§aFIGHT!');tell(b,'§aFIGHT!');},60);
}

// Prevent a normal player from self-authorizing a tier test. Tests are started
// by an administrator and results are written to the same tier ladder as ranked.
startTierTest=function(operator,target){
  if(!admin(operator))return tell(operator,'Only an administrator can start an official tier test.');
  if(!target||operator.id===target.id)return tell(operator,'Choose a different player to test.');
  if(inMatch(operator)||inMatch(target))return tell(operator,'A player is already in a match.');
  const kit=db.settings.tierTests?.kit&&KITS[db.settings.tierTests.kit]?db.settings.tierTests.kit:'Sword';
  const arena=db.settings.arenas[kit];
  if(!arena?.a||!arena?.b)return tell(operator,`Generate/configure the ${kit} arena first.`);
  const id=`tier_test|${operator.id}|${target.id}|${system.currentTick}`;
  db.matches[operator.id]={id,opponent:target.id,kit,mode:'tier_test',started:system.currentTick,testFor:target.id};
  db.matches[target.id]={id,opponent:operator.id,kit,mode:'tier_test',started:system.currentTick,testFor:target.id};
  pdata(operator).mode='tier_test';pdata(target).mode='tier_test';save();
  startMatchForTierTest(operator,target,kit,arena,id);
};
function startMatchForTierTest(operator,target,kit,arena,id){
  let dim;try{dim=world.getDimension(arena.dimension||'overworld');}catch{return tell(operator,'Tier test arena dimension unavailable.');}
  try{operator.teleport(arena.a,{dimension:dim});target.teleport(arena.b,{dimension:dim});}catch{return tell(operator,'Tier test teleport failed.');}
  giveKit(operator,kit);giveKit(target,kit);tell(operator,`Official tier test started: ${target.name} is being tested.`);tell(target,`Official tier test started. Win to pass this test.`);
}

// Better kit editor: inventory slot swaps, armor/offhand swaps, and reset.
function editKitLayout(player,kitName){
  const kit=KITS[kitName];if(!kit)return;
  const d=pdata(player);d.layouts=d.layouts||{};d.armorLayouts=d.armorLayouts||{};
  const base=kit.items.map(x=>x[0]);const saved=Array.isArray(d.layouts[kitName])?d.layouts[kitName].slice():base.slice();
  while(saved.length<base.length)saved.push(base[saved.length]);
  const f=new ActionFormData().title(`§c${kitName} Editor`).body('Swap any two canonical inventory slots, edit the armor/offhand arrangement, or reset this kit. No items can be added.');
  f.button('Swap inventory slots').button('Edit armor / offhand').button('Reset this kit layout').button('Back');
  form(player,()=>f).then(r=>{
    if(r.canceled)return;
    if(r.selection===0){const opts=saved.map((id,i)=>`${i+1}. ${id.replace('minecraft:','')}`);const m=new ModalFormData().title('Swap inventory slots').dropdown('First slot',opts,0).dropdown('Second slot',opts,Math.min(1,opts.length-1));m.show(player).then(v=>{if(v.canceled)return;const a=Number(v.formValues[0]),b=Number(v.formValues[1]);if(saved[a]&&saved[b]){[saved[a],saved[b]]=[saved[b],saved[a]];d.layouts[kitName]=saved;save();tell(player,'Inventory slot order saved.');}editKitLayout(player,kitName);});}
    else if(r.selection===1){const defaults=[...(KIT_ARMOR[kitName]||[]),null];const current=Array.isArray(d.armorLayouts[kitName])?d.armorLayouts[kitName].slice():defaults.slice();const opts=[...new Set([...defaults.filter(Boolean),...Object.values(KIT_ARMOR).flat(),null])];const labels=opts.map(x=>x?x.replace('minecraft:',''):'Empty');const m=new ModalFormData().title('Armor and offhand').body('Choose the canonical piece for each equipment slot. Duplicate pieces are blocked.').dropdown('Head',labels,Math.max(0,opts.indexOf(current[0]))).dropdown('Chest',labels,Math.max(0,opts.indexOf(current[1]))).dropdown('Legs',labels,Math.max(0,opts.indexOf(current[2]))).dropdown('Feet',labels,Math.max(0,opts.indexOf(current[3]))).dropdown('Offhand',labels,Math.max(0,opts.indexOf(current[4]??null)));
      m.show(player).then(v=>{if(v.canceled)return;const picked=v.formValues.map(i=>opts[Number(i)]??null);const nonempty=picked.filter(Boolean);if(new Set(nonempty).size!==nonempty.length){tell(player,'Each armor item can only be equipped once.');return editKitLayout(player,kitName);}const allowed=new Set([...defaults.filter(Boolean)]);if(picked.some(x=>x&&!allowed.has(x))){tell(player,'This kit can only use its own canonical armor pieces.');return editKitLayout(player,kitName);}d.armorLayouts[kitName]=picked;save();tell(player,'Armor/offhand layout saved.');editKitLayout(player,kitName);});}
    else if(r.selection===2){delete d.layouts[kitName];delete d.armorLayouts[kitName];save();tell(player,'Kit layout reset to default.');kitEditorMenu(player);}
    else kitEditorMenu(player);
  });
}

// Match safety: reject queueing during another mode and return lobby state cleanly.
const _flypvpLeaveRankedV12=leaveRanked;
leaveRanked=function(player){db.queues.ranked=db.queues.ranked.filter(q=>(typeof q==='string'?q:q.id)!==player.id);if(pdata(player).mode==='ranked_queue')pdata(player).mode='lobby';save();tell(player,'Left ranked queue.');};
const _flypvpJoinFFAV12=joinFFA;
joinFFA=function(player){if(inMatch(player)||db.queues.ranked.some(q=>(typeof q==='string'?q:q.id)===player.id))return tell(player,'Leave your current match/queue first.');if(db.queues.ffa.includes(player.id))return tell(player,'Already in FFA.');if(db.queues.ffa.length>=db.settings.maxFfaPlayers)return tell(player,'FFA is full.');const a=db.settings.arenas.FFA;if(!a)return tell(player,'FFA arena is not configured. Ask an admin to generate arenas.');let dim;try{dim=world.getDimension(a.dimension||'overworld');}catch{return tell(player,'FFA arena dimension unavailable.');}db.queues.ffa.push(player.id);pdata(player).mode='ffa';try{player.teleport({x:a.x,y:a.y,z:a.z},{dimension:dim});}catch{}giveKit(player,pdata(player).lastKit&&KITS[pdata(player).lastKit]?pdata(player).lastKit:'Sword');save();tell(player,'Joined FFA. Use /flypvp:ffa to leave.');};

// Staff directory and editor. Permissions are still checked by player tags;
// this is a directory, not an authorization source.
function staffMenu(player){
  const online=getPlayers();const entries=(db.staff||[]).slice();
  const body=entries.length?entries.map(x=>`${x.rank} §f${x.name} §7(${online.some(p=>p.id===x.id)?'Online':'Offline'})${x.description?`\n§8${x.description}`:''}`).join('\n\n'):'No staff listed.';
  const on=entries.filter(x=>online.some(p=>p.id===x.id)).length;
  tell(player,`§6FlyPvP Staff §7(${entries.length} total, ${on} online)\n${body}`);
}
function staffAdminMenu(player){
  if(!admin(player))return tell(player,'Admin permission required.');
  const f=new ActionFormData().title('Staff Management').body('Add or remove directory entries. This list does not grant permissions.');
  f.button('Add online player').button('Remove staff entry').button('Back');
  form(player,()=>f).then(r=>{if(r.canceled)return;if(r.selection===0){const ps=getPlayers().filter(x=>x.id!==player.id);if(!ps.length)return tell(player,'No other online players.');const a=new ActionFormData().title('Select staff member');ps.forEach(x=>a.button(x.name));form(player,()=>a).then(v=>{if(v.canceled)return;const target=ps[v.selection];if(!target)return;const ranks=['Owner','Admin','Moderator','Helper'];const m=new ModalFormData().title('Add staff').dropdown('Rank',ranks,3).textField('Short description','Helps players and moderates chat');m.show(player).then(z=>{if(z.canceled)return;db.staff=db.staff||[];db.staff=db.staff.filter(x=>x.id!==target.id);db.staff.push({id:target.id,name:target.name,rank:ranks[Number(z.formValues[0])]||'Helper',description:String(z.formValues[1]||'').slice(0,80)});save();tell(player,`${target.name} added to staff directory. Remember, assign actual permissions separately using tags.`);staffAdminMenu(player);});});}
    else if(r.selection===1){if(!db.staff?.length)return tell(player,'No staff entries.');const a=new ActionFormData().title('Remove staff');db.staff.forEach(x=>a.button(`${x.rank}: ${x.name}`));form(player,()=>a).then(v=>{if(v.canceled)return;const x=db.staff[v.selection];if(!x)return;db.staff=db.staff.filter(y=>y.id!==x.id);save();tell(player,`${x.name} removed from the directory.`);staffAdminMenu(player);});}
    else adminExpansionMenu(player);
  });
}

// Extend admin control with persistent settings and destructive-action guards.
function adminExpansionMenu(player){
  if(!admin(player))return tell(player,'Admin permission required.');
  const f=new ActionFormData().title('§cFlyPvP Admin').body(`Version ${FLYPVP_BUILD_VERSION}\nSettings are saved in this world.`)
   .button('Set lobby here').button('Generate Christmas lobby').button('Generate 11 arenas')
   .button('Refresh podiums').button('Set podium locations here').button('Tier configuration')
   .button('Ranked / FFA settings').button('Tournament controls').button('Staff directory manager')
   .button('NPC station toggle').button('Reset player statistics').button('Diagnostics').button('Back');
  form(player,()=>f).then(r=>{if(r.canceled)return;
    if(r.selection===0){db.settings.lobby={x:Math.floor(player.location.x),y:Math.floor(player.location.y),z:Math.floor(player.location.z),dimension:player.dimension.id};save();tell(player,'Lobby saved.');}
    else if(r.selection===1){const c=new MessageFormData().title('Generate Christmas lobby?').body('This places blocks only in air/liquid spaces. Continue?').button1('Cancel').button2('Generate');c.show(player).then(v=>{if(!v.canceled&&v.selection===1)generateLobby(player);});}
    else if(r.selection===2){const c=new MessageFormData().title('Generate arenas?').body('This creates the 11 kit arenas plus FFA near your current location. Choose a clear area.').button1('Cancel').button2('Generate');c.show(player).then(v=>{if(!v.canceled&&v.selection===1)generateArenas(player);});}
    else if(r.selection===3){refreshAllPodiums();tell(player,'Podiums refreshed.');}
    else if(r.selection===4){const pos={x:Math.floor(player.location.x),y:Math.floor(player.location.y)-1,z:Math.floor(player.location.z),dimension:player.dimension.id};podiumRefresh(player.dimension,pos,'duels');podiumRefresh(player.dimension,{...pos,z:pos.z+8},'ffa');podiumRefresh(player.dimension,{...pos,z:pos.z-8},'ranked');}
    else if(r.selection===5)tierSettingsMenu(player);
    else if(r.selection===6)rankedFfaSettings(player);
    else if(r.selection===7){const g=new ActionFormData().title('Tournament Controls').button('Create tournament').button('Start bracket').button('Advance a match').button('Back');form(player,()=>g).then(v=>{if(v.canceled)return;if(v.selection===0)createTournament(player);else if(v.selection===1)startTournament(player);else if(v.selection===2)tournamentAdvanceMenu(player);else adminExpansionMenu(player);});}
    else if(r.selection===8)staffAdminMenu(player);
    else if(r.selection===9){db.settings.npcs=db.settings.npcs||{};db.settings.npcs.enabled=!db.settings.npcs.enabled;save();tell(player,`Lobby station spawning ${db.settings.npcs.enabled?'enabled':'disabled'}. Regenerate lobby to apply.`);}
    else if(r.selection===10)resetPlayerStatsMenu(player);
    else if(r.selection===11){let bytes=0;try{bytes=world.getDynamicPropertyTotalByteCount();}catch{}tell(player,`FlyPvP ${FLYPVP_BUILD_VERSION}\nOnline: ${getPlayers().length}\nStored records: ${Object.keys(db.players).length}\nRanked queue: ${db.queues.ranked.length}\nFFA: ${db.queues.ffa.length}\nActive matches: ${Object.keys(db.matches).length/2}\nDynamic property bytes: ${bytes}\nTournament: ${db.tournament?.status||'none'}`);}
    else openMain(player);
  });
}
function rankedFfaSettings(player){if(!admin(player))return tell(player,'Admin permission required.');const s=db.settings;const m=new ModalFormData().title('Ranked / FFA Settings').slider('FFA player limit',2,64,1,Math.max(2,Math.min(64,s.maxFfaPlayers||24))).slider('Ranked queue expansion seconds',5,120,5,Math.max(5,Math.min(120,s.queueExpandSeconds||20))).slider('Ranked quit penalty',0,100,5,Math.max(0,Math.min(100,s.rankedQuitPenalty??30))).textField('Ranked kits (comma separated)',(s.rankedKits||['Sword','Axe','Mace']).join(',')).textField('HUD lines (use | between lines; placeholders: {player} {rank} {elo} {kills} {deaths} {wins} {losses} {kd} {kit} {online_players})',(s.scoreboardLines||[]).join('|')).toggle('Enable scoreboard HUD',!!s.scoreboard);m.show(player).then(r=>{if(r.canceled)return;s.rankedQuitPenalty=Math.max(0,Math.min(100,Number(r.formValues[2])||0));const kits=String(r.formValues[3]||'Sword').split(',').map(x=>x.trim()).filter(x=>KITS[x]);s.scoreboardLines=String(r.formValues[4]||'').split('|').map(x=>x.trim()).filter(Boolean).slice(0,10);s.maxFfaPlayers=Math.max(2,Math.min(64,Number(r.formValues[0])||24));s.queueExpandSeconds=Math.max(5,Math.min(120,Number(r.formValues[1])||20));s.rankedKits=[...new Set(kits.length?kits:['Sword'])];s.scoreboard=!!r.formValues[5];save();tell(player,'Ranked, FFA and HUD settings saved.');});}
function resetPlayerStatsMenu(player){if(!admin(player))return tell(player,'Admin permission required.');const ids=Object.keys(db.players);if(!ids.length)return tell(player,'No player records.');const f=new ActionFormData().title('Reset player stats');ids.forEach(id=>f.button(db.players[id].name||id));form(player,()=>f).then(r=>{if(r.canceled)return;const id=ids[r.selection];if(!id)return;const confirm=new MessageFormData().title('Confirm reset').body(`Permanently reset statistics, rating, tier tests and match history for ${db.players[id].name||id}? Kit layouts are retained.`).button1('Cancel').button2('Reset');confirm.show(player).then(v=>{if(v.canceled||v.selection!==1)return;const d=db.players[id];d.stats={kills:0,deaths:0,duelWins:0,duelLosses:0,ffaKills:0,ffaDeaths:0,tournamentWins:0,rankedWins:0,rankedLosses:0,rating:0,streak:0,highestTier:db.settings.tierTests.tiers[0]?.name||'Rookie'};d.tier=db.settings.tierTests.tiers[0]?.name||'Rookie';d.history=[];delete db.tierTestRecords[id];save();tell(player,'Player statistics reset.');});});}

// Keep player settings and leaderboard views useful and truthful.
function leaderMenu(player){
  const rows=Object.entries(db.players).map(([id,d])=>({id,name:d.name||id,s:d.stats||{},tier:d.tier||'Rookie'}));
  const ranked=rows.slice().sort((a,b)=>tierIndex(b.tier)-tierIndex(a.tier)||(b.s.rating||0)-(a.s.rating||0));
  const groups=[['Duel wins','duelWins'],['FFA kills','ffaKills'],['Ranked rating','rating'],['Tournament wins','tournamentWins'],['Total kills','kills']];
  const body=groups.map(([title,key])=>`§e${title}\n${rows.slice().sort((a,b)=>(b.s[key]||0)-(a.s[key]||0)).slice(0,5).map((x,i)=>`${i+1}. ${x.name} — ${x.s[key]||0}`).join('\n')||'No results'}`).join('\n\n')+`\n\n§bHighest tiers\n${ranked.slice(0,5).map((x,i)=>`${i+1}. ${x.name} — ${x.tier} (${x.s.rating||0})`).join('\n')}`;
  form(player,()=>new ActionFormData().title('§6Leaderboards').body(body).button('Back')).then(()=>openMain(player));
}
function kitMenu(player){const names=Object.keys(KITS);const f=new ActionFormData().title('§eKit Library').body('11 canonical kits. Armor and supported enchantments are included; saved layouts only move canonical items.');names.forEach(n=>f.button(`${n} — ${KITS[n].desc}`));f.button('Open Kit Editor');form(player,()=>f).then(r=>{if(r.canceled)return;if(r.selection===names.length)return kitEditorMenu(player);const n=names[r.selection];if(n)giveKit(player,n);});}

// Safer tier update and non-fraudulent tier-test progress. Rating drives rank;
// official tests are a gate, and each tier has its own pass counter.
updateTier=function(d){
  const tiers=(db.settings.tierTests?.tiers||[]).slice().sort((a,b)=>Number(a.rating||0)-Number(b.rating||0));
  if(!tiers.length)return;
  const eligible=tiers.filter(t=>(Number(d.stats?.rating)||0)>=Number(t.rating||0));
  const candidate=eligible[eligible.length-1]||tiers[0];
  const currentIndex=tiers.findIndex(t=>t.name===d.tier);
  const candidateIndex=tiers.findIndex(t=>t.name===candidate.name);
  // Rating losses may demote a player; rating alone never promotes them.
  // Promotions are awarded only by the official Tier Test flow.
  if(currentIndex<0||candidateIndex<currentIndex)d.tier=candidate.name;
  const highestIndex=tiers.findIndex(t=>t.name===(d.stats.highestTier||tiers[0].name));
  if(tiers.findIndex(t=>t.name===d.tier)>highestIndex)d.stats.highestTier=d.tier;
};
recordTierTest=function(winner,loser){const m=db.matches[winner.id];const targetId=m?.testFor;if(!targetId)return;const target=db.players[targetId];const rec=db.tierTestRecords[targetId]||(db.tierTestRecords[targetId]={wins:0,attempts:0,byTier:{},history:[]});rec.attempts=(rec.attempts||0)+1;const passed=winner.id===targetId;const current=target?.tier||tiersafe();const idx=Math.max(0,tierIndex(current));const next=db.settings.tierTests.tiers[idx+1];rec.history=rec.history||[];rec.history.push({result:passed?'PASS':'FAIL',tier:next?.name||current,opponent:loser.name,when:new Date().toISOString()});if(passed&&next){rec.byTier=rec.byTier||{};rec.byTier[next.name]=(rec.byTier[next.name]||0)+1;const required=Math.max(1,Number(next.testWins)||1);if(rec.byTier[next.name]>=required){target.tier=next.name;target.stats.highestTier=next.name;target.stats.rating=Math.max(target.stats.rating||0,next.rating||0);rec.byTier[next.name]=0;const live=getPlayers().find(p=>p.id===targetId);if(live)tell(live,`§aPromoted to ${next.color||'§f'}${next.name}!`);}}save();};
function tiersafe(){return db.settings.tierTests.tiers[0]?.name||'Rookie';}

// Persistent data migration and orphan cleanup after reload/restart.
function normalizeFlyPvPData(){
  db.version=2;db.players=db.players||{};db.settings=db.settings||cloneDefault().settings;db.settings.arenas=db.settings.arenas||{};db.queues=db.queues||{ranked:[],ffa:[]};db.queues.ranked=(db.queues.ranked||[]).filter(q=>q&&((typeof q==='string')||q.id));db.queues.ffa=(db.queues.ffa||[]).filter(x=>typeof x==='string');db.matches=db.matches||{};db.staff=db.staff||[];db.tierTestRecords=db.tierTestRecords||{};
  for(const [id,d] of Object.entries(db.players)){d.stats=Object.assign({kills:0,deaths:0,duelWins:0,duelLosses:0,ffaKills:0,ffaDeaths:0,tournamentWins:0,rankedWins:0,rankedLosses:0,rating:0,streak:0,highestTier:tiersafe()},d.stats||{});d.layouts=d.layouts||{};d.armorLayouts=d.armorLayouts||{};d.history=Array.isArray(d.history)?d.history:[];d.cosmetics=Array.isArray(d.cosmetics)?d.cosmetics:[];}
  // A world restart cannot resume an in-progress fight safely. Clear stale match
  // locks and queue entries rather than leaving players permanently trapped.
  for(const [id,m] of Object.entries(db.matches)){if(db.players[id])db.players[id].mode='lobby';}
  db.matches={};db.queues.ranked=[];db.queues.ffa=[];save();
}
try{normalizeFlyPvPData();}catch(e){log(`Data migration warning: ${e}`);}

// Refresh displays only when requested or when player data changes; retain a
// slower safety refresh for world restarts/administrative edits.
try{system.clearRun?.(undefined);}catch{}

// Automated tournament progression: online bracket matches are launched and
// completed through the normal duel match engine. Offline players remain pending.
function tournamentRoundLaunch(operator){
  if(!admin(operator))return tell(operator,'Admin permission required.');
  const t=db.tournament;if(!t||t.status!=='running')return tell(operator,'No running tournament.');
  let launched=0,waiting=0;
  for(let i=0;i<t.bracket.length;i++){
    const m=t.bracket[i];if(m.round!==t.round||m.winner||m.matchStarted)continue;
    if(!m.b){m.winner=m.a;m.winnerName=m.aName;continue;}
    const a=getPlayers().find(p=>p.id===m.a),b=getPlayers().find(p=>p.id===m.b);
    if(!a||!b||inMatch(a)||inMatch(b)){waiting++;continue;}
    const kit=(t.kit&&KITS[t.kit])?t.kit:'Sword';
    startMatch(a,b,kit,'tournament');
    if(db.matches[a.id]){m.matchStarted=true;m.matchId=`tournament|${t.round}|${i}|${system.currentTick}`;launched++;}else waiting++;
  }
  save();tell(operator,`Tournament round ${t.round}: launched ${launched} match(es), ${waiting} waiting for both players online/free.`);
}
const _flypvpFinishV12=finishMatch;
finishMatch=function(winner,loser,reason='defeat'){
  const m=db.matches[winner.id];
  if(m?.mode==='tournament'){
    const t=db.tournament;
    if(t?.status==='running'){
      const bracket=t.bracket.find(x=>x.round===t.round&&((x.a===winner.id&&x.b===loser.id)||(x.b===winner.id&&x.a===loser.id)));
      if(bracket){bracket.winner=winner.id;bracket.winnerName=winner.name;bracket.matchStarted=false;}
      const wp=pdata(winner),lp=pdata(loser);wp.stats.duelWins++;lp.stats.duelLosses++;
      wp.history.unshift({result:'W',opponent:loser.name,kit:m.kit,mode:'tournament'});lp.history.unshift({result:'L',opponent:winner.name,kit:m.kit,mode:'tournament'});
      delete db.matches[winner.id];delete db.matches[loser.id];wp.mode='lobby';lp.mode='lobby';save();tell(winner,'§aTournament match won!');tell(loser,'§cYou have been eliminated from this tournament.');lobby(winner);lobby(loser);
      const roundMatches=t.bracket.filter(x=>x.round===t.round);
      if(roundMatches.every(x=>x.winner)){
        const winners=roundMatches.map(x=>x.winner);
        if(winners.length===1){t.status='complete';const champion=db.players[winners[0]];if(champion)champion.stats.tournamentWins=(champion.stats.tournamentWins||0)+1;db.tournamentHistory.push({name:t.name,winner:winners[0],at:new Date().toISOString()});log(`Tournament ${t.name} complete. Champion: ${champion?.name||winners[0]}`);}
        else {t.round++;for(let i=0;i<winners.length;i+=2){const a=winners[i],b=winners[i+1];t.bracket.push({round:t.round,a,b,aName:db.players[a]?.name||a,bName:db.players[b]?.name||'BYE',winner:b?null:a,winnerName:b?null:(db.players[a]?.name||a),matchStarted:false});}}
      }
      save();
      if(t.status==='running'){tell(winner,`Next tournament round: ${t.round}. Ready matches will launch automatically when an admin is online.`);const op=getPlayers().find(admin);if(op)system.runTimeout(()=>tournamentRoundLaunch(op),40);}
      return;
    }
  }
  return _flypvpFinishV12(winner,loser,reason);
};
const _flypvpStartTournamentV12=startTournament;
startTournament=function(player){
  if(!admin(player))return tell(player,'Admin permission required.');
  const t=db.tournament;if(!t||t.players.length<2)return tell(player,'Tournament needs at least two registered players.');
  if(t.status==='running')return tournamentRoundLaunch(player);
  const ids=[...new Set(t.players)].filter(id=>db.players[id]);if(ids.length<2)return tell(player,'At least two valid registrations are required.');
  t.players=ids;t.status='running';t.round=1;t.bracket=[];
  for(let i=0;i<ids.length;i+=2){const a=ids[i],b=ids[i+1]||null;t.bracket.push({round:1,a,b,aName:db.players[a]?.name||a,bName:b?(db.players[b]?.name||b):'BYE',winner:b?null:a,winnerName:b?null:(db.players[a]?.name||a),matchStarted:false});}
  save();tell(player,'Single-elimination bracket created. Launching online round-one matches.');tournamentRoundLaunch(player);
};

// Ranked matchmaking uses the administrator's configured expansion interval and
// avoids duplicate IDs even when older saved queue entries were plain strings.
matchmake=function(){
  const online=getPlayers();const byId=new Map(online.map(p=>[p.id,p]));const now=system.currentTick;
  const q=db.queues.ranked.map(x=>typeof x==='string'?{id:x,joinedAt:now}:x).filter(x=>byId.has(x.id)&&!inMatch(byId.get(x.id))&&!db.queues.ffa.includes(x.id));
  const unique=[];const seen=new Set();for(const x of q)if(!seen.has(x.id)){seen.add(x.id);unique.push(x);}db.queues.ranked=unique;
  const interval=Math.max(5,Number(db.settings.queueExpandSeconds)||20)*20;
  for(let i=0;i<unique.length;i++)for(let j=i+1;j<unique.length;j++){
    const qa=unique[i],qb=unique[j],a=byId.get(qa.id),b=byId.get(qb.id);if(!a||!b||a.id===b.id)continue;
    const wait=Math.min(now-qa.joinedAt,now-qb.joinedAt);const allowed=100+Math.floor(wait/interval)*50;
    const da=pdata(a),dbb=pdata(b);if(Math.abs((da.stats.rating||0)-(dbb.stats.rating||0))>allowed)continue;
    const kits=(db.settings.rankedKits||[]).filter(k=>KITS[k]);if(!kits.length)return tell(a,'No valid ranked kits configured.');
    const kit=kits[(Math.floor(now/20)+i)%kits.length];db.queues.ranked=unique.filter(x=>x.id!==a.id&&x.id!==b.id);startMatch(a,b,kit,'ranked');save();return;
  }
  save();
};

// Tier editor supports adding, removing, editing and reordering the one official
// hierarchy used by tests, ranked and podiums.
function tierSettingsMenu(player){
  if(!admin(player))return tell(player,'Admin permission required.');
  const tiers=db.settings.tierTests.tiers;const f=new ActionFormData().title('Official Tier Ladder').body('This is the single tier hierarchy used by Tier Tests, Ranked and podiums.');
  tiers.forEach((t,i)=>f.button(`${i+1}. ${t.name} — ${t.rating} rating / ${t.testWins} test wins`));f.button('Add tier').button('Back');
  form(player,()=>f).then(r=>{if(r.canceled)return;if(r.selection===tiers.length){const m=new ModalFormData().title('Add tier').textField('Tier name','New Tier').textField('Color code','§f').slider('Minimum rating',0,5000,25,1200).slider('Required test wins',1,20,1,3);m.show(player).then(v=>{if(v.canceled)return;const name=String(v.formValues[0]||'').trim().replace(/[^A-Za-z0-9 _-]/g,'').slice(0,20);if(!name||tiers.some(t=>t.name.toLowerCase()===name.toLowerCase()))return tell(player,'Tier name is empty or already exists.');tiers.push({name,color:String(v.formValues[1]||'§f').slice(0,4),rating:Number(v.formValues[2])||0,testWins:Math.max(1,Number(v.formValues[3])||1),reward:name});tiers.sort((a,b)=>a.rating-b.rating);db.tiers=tiers;save();tierSettingsMenu(player);});return;}if(r.selection===tiers.length+1)return adminExpansionMenu(player);const t=tiers[r.selection];if(!t)return;const g=new ActionFormData().title(`Edit ${t.name}`).button('Edit values').button('Move up').button('Move down').button('Delete tier').button('Back');form(player,()=>g).then(v=>{if(v.canceled)return;const i=tiers.indexOf(t);if(v.selection===0){const m=new ModalFormData().title(`Edit ${t.name}`).textField('Tier name',t.name).textField('Color code',t.color||'§f').slider('Minimum rating',0,5000,25,t.rating||0).slider('Required test wins',1,20,1,t.testWins||1);m.show(player).then(z=>{if(z.canceled)return;const name=String(z.formValues[0]||t.name).trim().slice(0,20);if(tiers.some(x=>x!==t&&x.name.toLowerCase()===name.toLowerCase()))return tell(player,'Tier name already exists.');t.name=name;t.color=String(z.formValues[1]||'§f').slice(0,4);t.rating=Number(z.formValues[2])||0;t.testWins=Math.max(1,Number(z.formValues[3])||1);tiers.sort((a,b)=>a.rating-b.rating);db.tiers=tiers;save();tierSettingsMenu(player);});}else if(v.selection===1||v.selection===2){const j=i+(v.selection===1?-1:1);if(j<0||j>=tiers.length)return tierSettingsMenu(player);[tiers[i],tiers[j]]=[tiers[j],tiers[i]];tiers.forEach((x,k)=>{x.rating=Math.max(0,Number(x.rating)||k*100);});db.tiers=tiers;save();tierSettingsMenu(player);}else if(v.selection===3){if(tiers.length<=1)return tell(player,'Keep at least one tier.');const c=new MessageFormData().title('Delete tier').body(`Delete ${t.name}? Players assigned to it will be moved to the first tier.`).button1('Cancel').button2('Delete');c.show(player).then(z=>{if(z.canceled||z.selection!==1)return;const fallback=tiers[0].name;for(const d of Object.values(db.players))if(d.tier===t.name)d.tier=fallback;db.settings.tierTests.tiers=tiers.filter(x=>x!==t);db.tiers=db.settings.tierTests.tiers;save();tierSettingsMenu(player);});}else tierSettingsMenu(player);});});
}

// Offhand is part of the kit's canonical inventory: equipping it removes the
// same item from the carried slots so layouts cannot duplicate it.
const KIT_OFFHAND={MoneySMP:'minecraft:totem_of_undying',Axe:'minecraft:shield',NethPot:'minecraft:totem_of_undying'};
const _flypvpApplyArmorFinal=applyKitArmor;
applyKitArmor=function(player,kitName){
  try{const eq=player.getComponent('minecraft:equippable');if(!eq)return;const saved=pdata(player).armorLayouts?.[kitName];const defaults=[...(KIT_ARMOR[kitName]||[]),KIT_OFFHAND[kitName]||null];const layout=Array.isArray(saved)&&saved.length===5?saved:defaults;for(let i=0;i<5;i++){const id=layout[i];try{eq.setEquipment(EQUIP_SLOTS[i],id?itemWithEnchants(id,1,kitName):undefined);}catch{}}}catch{}
};
const _flypvpGiveKitFinal=giveKit;
giveKit=function(player,kitName){
  const kit=KITS[kitName];if(!kit)return tell(player,'Unknown kit.');const inv=player.getComponent('minecraft:inventory')?.container;if(!inv)return tell(player,'Inventory unavailable.');
  const data=pdata(player);data.layouts=data.layouts||{};data.armorLayouts=data.armorLayouts||{};const offhand=(data.armorLayouts[kitName]?.length===5?data.armorLayouts[kitName][4]:KIT_OFFHAND[kitName])||null;
  try{inv.clearAll();const canonical=kit.items.map(([id,count])=>({id,count})).filter(x=>x.id!==offhand);let order=Array.isArray(data.layouts[kitName])?data.layouts[kitName]:canonical.map(x=>x.id);const arranged=order.map(id=>canonical.find(x=>x.id===id)).filter(Boolean);for(const x of canonical)if(!arranged.some(y=>y.id===x.id))arranged.push(x);arranged.slice(0,inv.size).forEach((x,i)=>{try{inv.setItem(i,itemWithEnchants(x.id,x.count,kitName));}catch{}});applyKitArmor(player,kitName);data.lastKit=kitName;data.activeKit=kitName;save();tell(player,`Loaded ${kitName} with armor, offhand and supported enchantments.`);}catch(e){tell(player,`Kit load failed: ${e}`);}
};
// Keep editor selections constrained to this kit's own armor and items.
const _flypvpEditKitLayoutFinal=editKitLayout;
editKitLayout=function(player,kitName){
  const kit=KITS[kitName];if(!kit)return;const d=pdata(player);d.armorLayouts=d.armorLayouts||{};const defaults=[...(KIT_ARMOR[kitName]||[]),KIT_OFFHAND[kitName]||null];const current=Array.isArray(d.armorLayouts[kitName])?d.armorLayouts[kitName].slice():defaults.slice();const f=new ActionFormData().title(`§c${kitName} Armor Editor`).body('Edit armor/offhand using only this kit’s canonical items.');f.button('Edit armor and offhand').button('Reset armor layout').button('Edit inventory layout').button('Back');
  form(player,()=>f).then(r=>{if(r.canceled)return;if(r.selection===2)return _flypvpEditKitLayoutFinal(player,kitName);if(r.selection===3)return kitEditorMenu(player);if(r.selection===1){delete d.armorLayouts[kitName];save();tell(player,'Armor layout reset.');return editKitLayout(player,kitName);}if(r.selection===0){const armorAllowed=KIT_ARMOR[kitName]||[];const invAllowed=kit.items.map(x=>x[0]);const options=[...new Set([...armorAllowed,...invAllowed,null])];const labels=options.map(x=>x?x.replace('minecraft:',''):'Empty');const m=new ModalFormData().title('Armor / offhand slots').body('Armor slots accept this kit’s armor only. Offhand may use any one canonical kit item.').dropdown('Head',labels,Math.max(0,options.indexOf(current[0]))).dropdown('Chest',labels,Math.max(0,options.indexOf(current[1]))).dropdown('Legs',labels,Math.max(0,options.indexOf(current[2]))).dropdown('Feet',labels,Math.max(0,options.indexOf(current[3]))).dropdown('Offhand',labels,Math.max(0,options.indexOf(current[4]??null)));m.show(player).then(v=>{if(v.canceled)return;const chosen=v.formValues.map(i=>options[Number(i)]??null);for(let i=0;i<4;i++)if(chosen[i]&&!armorAllowed.includes(chosen[i]))return tell(player,'That item cannot be equipped in an armor slot.');if(chosen[4]&&!invAllowed.includes(chosen[4]))return tell(player,'Offhand item must belong to this kit.');const used=chosen.filter(Boolean);if(new Set(used).size!==used.length)return tell(player,'An item cannot occupy two equipment slots.');d.armorLayouts[kitName]=chosen;save();tell(player,'Armor/offhand layout saved.');editKitLayout(player,kitName);});}});
};

// Remove stale FlyPvP station entities before recreating them to prevent lobby
// regeneration from multiplying NPC/marker entities.
const _flypvpSpawnStations=spawnLobbyStations;
spawnLobbyStations=function(dim,origin){
  try{for(const e of dim.getEntities({tags:['flypvp_station']}))e.remove();}catch{}
  return _flypvpSpawnStations(dim,origin);
};

// Cosmetic unlocks are achievement-based, not granted by clicking the menu.
function cosmeticsMenu(player){
  const d=pdata(player),s=d.stats;d.cosmetics=d.cosmetics||[];
  const catalog=[
    {name:'Snowfall',desc:'Unlock at 10 FFA kills',unlocked:(s.ffaKills||0)>=10},
    {name:'Ember trail',desc:'Unlock at 25 total kills',unlocked:(s.kills||0)>=25},
    {name:'Victory sparkle',desc:'Unlock at 10 duel wins',unlocked:(s.duelWins||0)>=10},
    {name:'Champion title',desc:'Unlock at 3 tournament wins',unlocked:(s.tournamentWins||0)>=3}
  ];
  for(const c of catalog)if(c.unlocked&&!d.cosmetics.includes(c.name))d.cosmetics.push(c.name);
  const f=new ActionFormData().title('§dCosmetics').body(`Unlocked: ${d.cosmetics.join(', ')||'None'}\nCosmetics are visual-only and never change combat stats.`);
  catalog.forEach(c=>f.button(`${d.cosmetics.includes(c.name)?(d.activeCosmetic===c.name?'§a✓ Active ':'§aUnlocked '):'§7Locked '}${c.name}\n§8${c.desc}`));f.button('Disable active cosmetic');f.button('Back');
  form(player,()=>f).then(r=>{if(r.canceled)return;if(r.selection===catalog.length){d.activeCosmetic='';save();tell(player,'Cosmetic disabled.');return cosmeticsMenu(player);}if(r.selection===catalog.length+1)return openMain(player);const c=catalog[r.selection];if(!c)return;if(!d.cosmetics.includes(c.name))return tell(player,`Not unlocked yet: ${c.desc}.`);d.activeCosmetic=d.activeCosmetic===c.name?'':c.name;save();tell(player,`Active cosmetic: ${d.activeCosmetic||'none'}.`);});
}

// Statistics menu includes recent match history and complete mode separation.
function statsMenu(player){const d=pdata(player),s=d.stats;const history=(d.history||[]).slice(0,5).map(x=>`${x.result} ${x.mode||'duel'} vs ${x.opponent} (${x.kit||'—'})`).join('\n')||'No completed matches.';const body=`§bCombat\nKills: ${s.kills||0} | Deaths: ${s.deaths||0} | K/D: ${((s.kills||0)/Math.max(1,s.deaths||0)).toFixed(2)}\n\n§eDuels\nWins: ${s.duelWins||0} | Losses: ${s.duelLosses||0}\n\n§cFFA\nKills: ${s.ffaKills||0} | Deaths: ${s.ffaDeaths||0} | Streak: ${s.ffaStreak||0}\n\n§6Tournament wins: ${s.tournamentWins||0}\n§dRanked\nWins: ${s.rankedWins||0} | Losses: ${s.rankedLosses||0} | Rating: ${s.rating||0}\nTier: ${d.tier||'Rookie'} | Highest: ${s.highestTier||'Rookie'}\n\n§fRecent matches\n${history}`;form(player,()=>new ActionFormData().title('§bStatistics').body(body).button('Back')).then(()=>openMain(player));}

// FFA streak is independent of ranked/duel win streak.
const _flypvpHandleDeathV12=handleDeath;
handleDeath=function(player,killer){
  const d=pdata(player);d.stats.deaths=(d.stats.deaths||0)+1;
  if(d.mode==='ffa'){d.stats.ffaDeaths=(d.stats.ffaDeaths||0)+1;d.stats.ffaStreak=0;}
  const match=db.matches[player.id];if(match){const opponent=getPlayers().find(x=>x.id===match.opponent);if(opponent)finishMatch(opponent,player,'death');else{delete db.matches[player.id];d.mode='lobby';save();lobby(player);}return;}
  if(d.mode==='ffa'){const id=player.id;system.runTimeout(()=>{const live=getPlayers().find(x=>x.id===id);if(!live||!db.queues.ffa.includes(id))return;const a=db.settings.arenas.FFA;if(!a)return;try{live.teleport({x:a.x,y:a.y,z:a.z},{dimension:world.getDimension(a.dimension||'overworld')});}catch{}giveKit(live,pdata(live).lastKit&&KITS[pdata(live).lastKit]?pdata(live).lastKit:'Sword');},20);}save();
};

// Tier tests are operator-run only; the public menu remains readable.
tierTestMenu=function(player){const d=pdata(player),tiers=db.settings.tierTests.tiers,idx=Math.max(0,tierIndex(d.tier)),next=tiers[idx+1];const rec=db.tierTestRecords[player.id]||{attempts:0,history:[]};const progress=next?(rec.byTier?.[next.name]||0):0;const f=new ActionFormData().title('§bTier Tests').body(`Current tier: ${d.tier}\nNext tier: ${next?.name||'Maximum tier'}\nTest progress: ${progress}/${next?.testWins||0}\nAttempts: ${rec.attempts||0}\n\nOfficial tests are started by an administrator and use the shared ranked tier ladder.`).button('View test history').button('Back');if(admin(player))f.button('Start official test');form(player,()=>f).then(r=>{if(r.canceled)return;if(r.selection===0)tell(player,(rec.history||[]).slice(-10).map(x=>`${x.result} ${x.tier} vs ${x.opponent} — ${x.when}`).join('\n')||'No test history.');else if(r.selection===1)openMain(player);else if(r.selection===2&&admin(player))playerPicker(player,'tier_test');});};

// Proper ranked quit penalties and tournament forfeits on disconnect.
world.afterEvents.playerLeave.subscribe(ev=>{
  const id=ev.playerId;const m=db.matches[id];const quitter=db.players[id];
  db.queues.ranked=db.queues.ranked.filter(q=>(typeof q==='string'?q:q.id)!==id);db.queues.ffa=db.queues.ffa.filter(x=>x!==id);
  if(m){
    const opponent=getPlayers().find(p=>p.id===m.opponent);
    if(m.mode==='ranked'&&quitter){quitter.stats.rankedLosses=(quitter.stats.rankedLosses||0)+1;quitter.stats.rating=Math.max(0,(quitter.stats.rating||0)-(Number(db.settings.rankedQuitPenalty)||30));quitter.stats.streak=0;updateTier(quitter);}
    if(m.mode==='tier_test'){
      // A disconnected test is void; it never grants or removes a tier.
    } else if(opponent){
      const od=pdata(opponent);
      if(m.mode==='ranked'){od.stats.rankedWins=(od.stats.rankedWins||0)+1;od.stats.rating=(od.stats.rating||0)+20;od.stats.streak=(od.stats.streak||0)+1;updateTier(od);}
      else if(m.mode==='tournament'){
        const t=db.tournament;const bracket=t?.bracket?.find(x=>x.round===t.round&&((x.a===opponent.id&&x.b===id)||(x.b===opponent.id&&x.a===id)));
        if(bracket){bracket.winner=opponent.id;bracket.winnerName=opponent.name;bracket.matchStarted=false;}
        if(t&&t.bracket.filter(x=>x.round===t.round).every(x=>x.winner)){const winners=t.bracket.filter(x=>x.round===t.round).map(x=>x.winner);if(winners.length===1){t.status='complete';const champ=db.players[winners[0]];if(champ)champ.stats.tournamentWins=(champ.stats.tournamentWins||0)+1;db.tournamentHistory.push({name:t.name,winner:winners[0],at:new Date().toISOString()});}else{t.round++;for(let i=0;i<winners.length;i+=2){const a=winners[i],b=winners[i+1];t.bracket.push({round:t.round,a,b,aName:db.players[a]?.name||a,bName:b?(db.players[b]?.name||b):'BYE',winner:b?null:a,winnerName:b?null:(db.players[a]?.name||a),matchStarted:false});}}}
      } else od.stats.duelWins=(od.stats.duelWins||0)+1;
      od.mode='lobby';delete db.matches[opponent.id];lobby(opponent);tell(opponent,'Opponent disconnected; you won by forfeit.');
    }
    delete db.matches[id];
  }
  if(quitter)quitter.mode='lobby';save();
});
