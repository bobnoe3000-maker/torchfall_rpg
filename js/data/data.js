/* SALIENT — every tunable number and every name lives here. */
export const TOWERS={
  sentinel:{n:'Sentinel',role:'Autocannon',d:'Fast tracking fire. Hits ground and air.',cost:50,hp:300,range:13,dmg:8,rate:4,air:1,ground:1,fx:'tracer'},
  arc:{n:'Arc Coil',role:'Chain lightning',d:'Leaps between up to five targets. Shreds swarms.',cost:80,hp:280,range:10,dmg:17,rate:1.15,chain:5,air:1,ground:1,fx:'arc'},
  cryo:{n:'Stasis Projector',role:'Area slow',d:'Pulses a field that halves enemy speed.',cost:70,hp:280,range:10,dmg:6,rate:.8,pulse:1,slow:.5,air:1,ground:1,fx:'cryo'},
  mortar:{n:'Hammerfall',role:'Siege mortar',d:'Long-range shells with a wide blast. Ground only.',cost:110,hp:260,range:21,min:5,dmg:70,rate:.42,splash:3.4,ground:1,fx:'shell'},
  aegis:{n:'Aegis Pylon',role:'Repair field',d:'Continuously repairs troops, turrets and relays.',cost:90,hp:420,range:11,heal:9,rate:1,fx:'heal'},
  lance:{n:'Helios Lance',role:'Piercing beam',d:'A beam that burns through everything in line.',cost:150,hp:300,range:23,dmg:150,rate:.45,pierce:1,air:1,ground:1,fx:'lance'},
};
export const TROOPS={
  rifle:{n:'Vanguard',role:'Rifle squad',d:'Four rifles. Cheap, steady, never enough of them.',cost:35,cd:3,count:4,hp:66,dmg:6.5,rate:2.2,range:8.5,speed:4.4,r:.5,air:1,fx:'tracer'},
  bulwark:{n:'Bulwark',role:'Shield infantry',d:'Two heavy shields that hold the line so others can shoot.',cost:55,cd:6,count:2,hp:300,armor:3,dmg:17,rate:1.1,range:2.4,speed:4,r:.7,fx:'slam'},
  skimmer:{n:'Skimmer',role:'Hover cavalry',d:'Fast gun platforms. First to arrive, first in trouble.',cost:65,cd:6,count:2,hp:130,dmg:9,rate:4,range:9.5,speed:8,r:.9,air:1,fx:'tracer'},
  mantis:{n:'Mantis',role:'Assault walker',d:'Bipedal cannon walker with explosive rounds.',cost:120,cd:11,count:1,hp:780,armor:5,dmg:36,rate:1.7,range:10.5,splash:1.7,speed:3.2,r:1.2,air:1,fx:'cannon'},
  crawler:{n:'Longbow',role:'Siege crawler',d:'Outranges every spine. Keep something in front of it.',cost:150,cd:15,count:1,hp:380,armor:2,dmg:120,rate:.38,range:18,splash:3.4,speed:3,r:1.4,fx:'shell'},
  valkyrie:{n:'Valkyrie',role:'Gunship',d:'Flies over the swarm and burns what it finds.',cost:170,cd:18,count:1,hp:460,armor:2,dmg:22,rate:5,range:10.5,speed:6,r:1.3,fly:1,air:1,fx:'tracer'},
};
/* c = how much of a wave's budget one costs */
export const FOES={
  skitter:{n:'Skitter',c:1,hp:27,dmg:5,rate:1.5,range:1.4,speed:5.2,r:.45},
  spitter:{n:'Spitter',c:2.6,hp:50,dmg:9,rate:.8,range:9,speed:3.6,r:.6,fx:'acid'},
  wisp:{n:'Wisp',c:2.6,hp:42,dmg:6,rate:1.5,range:5,speed:5.6,r:.6,fly:1,fx:'acid'},
  burster:{n:'Burster',c:3.2,hp:60,dmg:75,rate:9,range:1.6,speed:6.2,r:.6,splash:3,suicide:1},
  carapace:{n:'Carapace',c:9,hp:440,armor:5,dmg:30,rate:.8,range:2,speed:2.5,r:1.2},
  matron:{n:'Matron',c:28,hp:1500,armor:4,dmg:42,rate:.5,range:9,splash:2.4,speed:1.9,r:1.9,fx:'acid',brood:5},
  herald:{n:'Herald',c:999,hp:4000,armor:6,dmg:48,rate:.75,range:12,splash:3,speed:1.5,r:2.9,fx:'acid',brood:4,boss:1},
};
export const PLANETS=[
  {id:'khepri',n:'Khepri',sub:'The first foothold',d:'Rust canyons at the edge of Thrum space. The hives here are young and thin.',foes:['skitter','spitter'],
    pal:{low:'#5e4a38',high:'#8f7354',rock:'#41332a',strata:'#7a5a40',sky:'#8d7a62',zen:'#3a3f42',fog:'#75634f',sun:'#ffdcae',amb:'#66707a',flora:'#77704c',plate:'#a8946c',flesh:'#5a2a2c'},flora:'mesa',glow:'#e0521c',
    p:{a:'#4e3a2c',b:'#94744f',c:'#2e241f',atm:'#a8896a',seed:1.3,bands:.55}},
  {id:'vessa',n:'Vessa',sub:'The breathing forest',d:'Fungus as tall as watchtowers hides burrows on every ridge. Wisps hunt your haulers.',foes:['skitter','spitter','wisp'],
    pal:{low:'#2e3524',high:'#525a38',rock:'#292b24',strata:'#474a36',sky:'#5c6a58',zen:'#1c2626',fog:'#434f42',sun:'#e6ecc4',amb:'#566a66',flora:'#8c8a4a',plate:'#55603a',flesh:'#6a4038'},flora:'fungus',glow:'#b4c02a',
    p:{a:'#1f2a20',b:'#56603c',c:'#141c1e',atm:'#8a9a78',seed:4.1,bands:.1}},
  {id:'thole',n:'Thole',sub:'The long night',d:'Glacier world. Bursters tunnel beneath the ice and come up under your turrets.',foes:['skitter','spitter','burster','carapace'],
    pal:{low:'#66707a',high:'#a9b1b6',rock:'#363c44',strata:'#5c666e',sky:'#7c8894',zen:'#252c36',fog:'#6e7984',sun:'#e8ecf0',amb:'#66768a',flora:'#8fa4b0',plate:'#7e7c88',flesh:'#4c2c48'},flora:'ice',glow:'#9a4fc8',
    p:{a:'#5c6872',b:'#b4bcc0',c:'#2c3640',atm:'#93a3b2',seed:7.7,bands:.2}},
  {id:'pyrrha',n:'Pyrrha',sub:'The forge world',d:'Lava-split basalt. The Thrum armour themselves in cooled stone.',foes:['skitter','spitter','wisp','burster','carapace','matron'],
    pal:{low:'#2a2624',high:'#4a413a',rock:'#191615',strata:'#3a2822',sky:'#6c3c26',zen:'#191214',fog:'#43281e',sun:'#ffbe8a',amb:'#5a4c50',flora:'#8a4422',plate:'#3a3430',flesh:'#6a2418'},flora:'basalt',glow:'#ff6418',
    p:{a:'#1c1818',b:'#463830',c:'#d8480e',atm:'#a8542c',seed:9.2,bands:.05,lava:1}},
  {id:'maw',n:'The Maw',sub:'Thrum homeworld',d:'There is no soil here. Everything underfoot is alive, and it knows you.',foes:['skitter','spitter','wisp','burster','carapace','matron'],
    pal:{low:'#3e2628',high:'#6c4440',rock:'#241618',strata:'#543034',sky:'#63383a',zen:'#170e14',fog:'#40262a',sun:'#ffd0b4',amb:'#64525e',flora:'#8c4a42',plate:'#7a2a26',flesh:'#54304a'},flora:'bone',glow:'#d8301e',
    p:{a:'#26161a',b:'#66403a',c:'#a82a1c',atm:'#8c4a44',seed:12.4,bands:.0,lava:.6}},
];
const OPN=[['Landfall','Dry Vein','The Red Stair'],['Spore Gate','Lantern Deep','Mother Root'],['White Shelf','Glass Teeth','The Undertow'],['Cinder Road','Slag Harbor','Anvil Heart'],['First Skin','The Gullet','The Thrum']];
export const OPS=PLANETS.flatMap((p,pi)=>[0,1,2].map(o=>({
  id:pi*3+o,planet:pi,op:o,n:OPN[pi][o],sectors:Math.min(7,3+o+(pi>=2?1:0)),
  diff:[1,1.16,1.26][o]*[1,1.43,2.0,2.6,3.05][pi],boss:o===2,seed:101+pi*37+o*11,
  reward:{alloy:Math.round((160+90*o)*Math.pow(1.55,pi)),flux:Math.round((50+30*o)*Math.pow(1.55,pi)),intel:3+o+pi},
})));
/* research: b=branch, r=row. cost in intel (and flux). fx keys are read by meta.mods() */
export const TECH=[
  {id:'log1',b:0,r:0,n:'Fast loaders',d:'Haulers move 25% faster.',i:2,f:20,fx:{haulSpeed:.25}},
  {id:'log2',b:0,r:1,n:'Deep cores',d:'Extractors yield 30% more.',i:4,f:60,req:'log1',fx:{yield:.3}},
  {id:'log3',b:0,r:2,n:'Convoy doctrine',d:'Two more haulers on every mission.',i:6,f:120,req:'log2',fx:{haulers:2}},
  {id:'log4',b:0,r:3,n:'Hardened relays',d:'Relays have 60% more hull.',i:9,f:220,req:'log3',fx:{relayHp:.6}},
  {id:'log5',b:0,r:4,n:'Tether network',d:'Cut-off turrets keep full fire rate.',i:14,f:400,req:'log4',fx:{tether:1}},
  {id:'war1',b:1,r:0,n:'Field plating',d:'Troops have 15% more health.',i:2,f:20,fx:{troopHp:.15}},
  {id:'war2',b:1,r:1,n:'Hot-load rounds',d:'Troops deal 15% more damage.',i:4,f:60,req:'war1',fx:{troopDmg:.15}},
  {id:'war3',b:1,r:2,n:'Forced march',d:'Troops move 20% faster.',i:6,f:120,req:'war2',fx:{troopSpeed:.2}},
  {id:'war4',b:1,r:3,n:'Standing orders',d:'Deploy cooldowns are 30% shorter.',i:9,f:220,req:'war3',fx:{cd:.3}},
  {id:'war5',b:1,r:4,n:'Second skin',d:'Troops have 35% more health.',i:14,f:400,req:'war4',fx:{troopHp:.35}},
  {id:'for1',b:2,r:0,n:'Prefab hulls',d:'Turrets cost 12% less.',i:2,f:20,fx:{towerCost:.12}},
  {id:'for2',b:2,r:1,n:'Focus optics',d:'Turrets reach 12% further.',i:4,f:60,req:'for1',fx:{towerRange:.12}},
  {id:'for3',b:2,r:2,n:'Overcharge',d:'New command: turrets fire at double rate for 8 seconds.',i:6,f:120,req:'for2',fx:{overcharge:1}},
  {id:'for4',b:2,r:3,n:'Orbital relay',d:'Orbital Lance recharges 35% faster.',i:9,f:220,req:'for3',fx:{orbital:.35}},
  {id:'for5',b:2,r:4,n:'Twin emitters',d:'Turrets deal 30% more damage.',i:14,f:400,req:'for4',fx:{towerDmg:.3}},
];
export const BRANCHES=['Logistics','Warfare','Fortification'];
/* op id that must be cleared before each blueprint appears */
export const UNLOCK={troops:{rifle:0,bulwark:0,skimmer:2,mantis:4,crawler:7,valkyrie:9},towers:{sentinel:0,arc:0,cryo:1,mortar:3,aegis:5,lance:8}};
export const BUILDINGS={
  hq:{n:'Bridge',d:'Tougher landers and more starting supply on every mission.',max:8},
  barracks:{n:'Troops',d:'Train drop reserves and upgrade every squad.',max:8},
  foundry:{n:'Turrets',d:'Upgrade turret blueprints.',max:1},
  lab:{n:'Research',d:'Turn captured intel into doctrine.',max:1},
  refinery:{n:'Refinery',d:'Works while you are away, up to eight hours.',max:8},
  starport:{n:'Flight deck',d:'Choose the next mission.',max:1},
};
