;(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.CoverArt = api;
})(typeof globalThis === 'undefined' ? this : globalThis, function () {
  'use strict';
  // Original single-stroke foil plates. ViewBox 0 0 100 100, round 2-unit
  // strokes with no fill. Keep all coordinates inside the debossed frame.
  const gold = '#ffe4a0';
  const colors = [
    ['sage', 'Olive sage', '#566348'],
    ['rose', 'Dusty rose', '#914E5D'],
    ['navy', 'Midnight', '#283B56'],
    ['plum', 'Damson', '#633953'],
    ['forest', 'Pine', '#274B40'],
    ['terracotta', 'Terracotta', '#994D36'],
    ['cocoa', 'Cocoa', '#5D4036'],
    ['teal', 'Lagoon', '#215C61'],
    ['red', 'Cranberry', '#982536'],
    ['violet', 'Iris', '#51417F'],
    ['denim', 'Denim', '#315C85'],
    ['ochre', 'Ochre', '#865C1C'],
  ].map(([id,name,hex])=>({id,name,hex}));

  const oval=(x,y,r,s=r)=>`M${x-r} ${y}a${r} ${s} 0 1 0 ${2*r} 0a${r} ${s} 0 1 0 ${-2*r} 0Z`;
  const star=(x,y,k=1)=>`M${x} ${y-k*7}q${k} ${k*6} ${k*5} ${k*7}q${-k*4} ${k} ${-k*5} ${k*7}q${-k} ${-k*6} ${-k*5} ${-k*7}q${k*4} ${-k} ${k*5} ${-k*7}Z`;
  const bloom=(x,y)=>`M${x-4} ${y-4}c-3 -10 11 -10 8 0c10 -6 14 7 3 8c8 9 -5 14 -7 4c-2 10 -15 5 -7 -4c-11 -1 -7 -14 3 -8Z`+oval(x,y,2.4);
  // Reflect an absolute, coordinate-pair-only path about the album centre.
  function wings(path){
    let x=false;
    return path+' '+path.replace(/\d+(?:\.\d+)?/g,n=>(x=!x)?String(100-Number(n)):n);
  }
  const motifs = [
    ['sprig','Olive sprig',
      'M26 92Q43 69 60 33M30 86Q23 77 18 67M32 81C19 82 11 67 11 56C26 62 32 67 32 81Z'+
      'M38 74C50 59 65 64 77 61C66 75 54 80 38 74ZM39 74L67 66'+
      'M43 63C28 56 24 41 27 28C40 36 42 46 43 63ZM44 63L31 40'+
      'M49 55C54 41 76 35 89 37C79 49 67 54 49 55ZM49 55L77 42'+
      'M57 39C51 28 58 16 72 7C71 25 68 33 57 39ZM58 36L67 17M47 57Q45 44 48 36'+
      oval(49,31,3.8,5.5)+'M57 39Q68 30 77 29'+oval(81,27,4.7,3.5)],
    ['bouquet','Wildflowers',
      'M40 91Q52 64 53 33M61 91Q50 68 30 47M48 94Q53 67 71 47M53 67Q35 53 18 58Q27 67 48 65M54 68Q66 54 83 55Q76 65 57 67'+
      'M39 54Q40 41 33 24Q30 36 36 44M59 66Q62 39 76 19M71 27Q68 19 75 14Q80 19 71 27M65 39Q61 31 64 26'+
      bloom(51,21)+bloom(23,37)+bloom(78,36)+
      'M52 73C36 61 24 77 39 78Q45 78 52 73C67 61 78 75 66 78Q59 79 52 73M52 74Q40 89 27 86M53 74Q67 89 74 85'],
    ['heart','Heart garland',
      wings('M50 86C40 76 10 54 10 33C10 10 37 7 50 30M50 78C42 69 16 49 16 33C16 20 30 14 40 26')+
      'M34 65Q52 57 62 34M44 60C34 55 33 47 35 41Q45 44 44 60ZM46 59Q57 47 69 52Q61 61 46 59ZM54 48Q45 40 50 33Q58 39 54 48ZM57 44Q68 32 73 37Q70 46 57 44Z'+oval(62,30,3.5)],
    ['butterfly','Butterfly',
      wings('M48 48C37 25 8 5 9 23Q12 48 30 51C9 55 20 89 37 80Q48 74 48 58M46 48Q32 26 16 23Q16 41 34 47L46 50M43 54Q20 51 24 65Q32 77 43 54M27 29Q30 40 44 48M34 51Q41 52 47 53M50 40Q47 27 40 21M25 80Q22 85 25 89')+
      oval(50,55,2.9,14)+oval(50,39,3.3)+oval(40,20,1.3)+oval(60,20,1.3)+oval(32,64,3)+oval(68,64,3)],
    ['shell','Scallop shell',
      wings('M50 86Q21 71 10 48Q5 40 14 34Q13 24 25 24Q28 14 39 18Q44 13 50 13M14 34Q23 56 48 84M25 24Q32 53 49 83M39 18Q41 52 50 85M31 73L27 84Q39 90 50 86M20 33L24 40M32 27L34 34M44 23L45 31')+'M50 19V70'],
    ['sun','Morning light',
      'M8 60H92M26 60A24 24 0 0 1 74 60M32 59A18 18 0 0 1 68 59M50 29V11'+
      wings('M42 30L39 20M34 33L24 18M26 39L18 31M21 47L7 41M19 54L11 53')+
      'M13 68Q22 64 31 68T49 68T67 68T85 68M24 76Q30 73 39 76T57 76T75 76M36 84Q44 81 51 84T64 84'],
    ['moon','Moon and stars',
      'M57 10A40 40 0 1 0 89 64C46 80 25 31 57 10ZM45 17Q23 27 25 47M26 54Q33 78 55 80'+star(68,33,1.7)+star(53,45,.78)+star(83,51,.7)+oval(81,19,1.8)+oval(63,54,1.6)+oval(53,26,1.2)],
    ['mountains','Alpine lake',
      'M6 67L36 24L54 50L66 34L93 67ZM27 37L33 41L36 36L39 41L43 35M58 45L63 48L67 44L71 48L74 44M54 50L43 66M36 24L31 56L25 66M66 34L62 57L57 66M15 74H49M56 74H82M28 80H40M47 80H72M40 86H55'+oval(55,23,9)+'M13 27Q18 25 21 30Q22 23 27 23M70 14Q74 12 77 16Q78 12 83 12'],
    ['house','Home',
      'M14 49L50 15L86 49L81 55L50 25L19 55ZM22 52V83H78V52M64 28V15H74V37M61 82V56H46V82M50 69H51M29 56H40V69H29ZM29 62H40M35 56V69M65 56H72V69H65ZM14 83H87M24 77Q15 70 13 80M78 77Q85 69 88 78M67 10Q73 5 79 9'+oval(50,41,6)+'M50 35V47M44 41H56'],
    ['envelope','Love letter',
      'M11 39L24 30M76 30L89 39V82H11V39L50 64L89 39M24 47V17H76V47M13 80L40 58M87 80L60 58M30 25H45M30 30H38'+
      'M50 54C47 51 36 44 38 38C40 32 47 33 50 38C53 33 60 32 62 38C64 44 53 51 50 54Z'+star(68,29,.7)],
    ['tree','Evergreen',
      star(50,12,.9)+wings('M50 20Q43 33 32 39Q35 43 42 41Q33 50 23 54Q26 60 37 57Q30 66 13 73Q20 80 32 76Q40 82 50 78M45 79L45 89L50 89')+
      'M32 48Q51 56 62 44M26 65Q49 76 73 63'+oval(39,53,2.3)+oval(53,52,2.3)+oval(61,67,2.3)+oval(46,70,2.3)+star(73,31,.7)+star(22,28,.5)],
    ['cake','Birthday cake',
      'M17 79V47Q17 40 25 40H75Q83 40 83 47V79ZM17 51Q23 64 30 51Q37 64 44 51Q50 64 56 51Q63 64 70 51Q77 64 83 51M17 71H83M9 79H91L82 85H18Z'+
      [34,50,66].map(x=>'M'+(x-3)+' 40v-15h6v15m-6 -5l6 -5m-3 -9c-9 -2 -1 -11 0 -12c1 1 9 10 0 12Z').join('')+
      [24,37,50,63,76].map(x=>oval(x,65,1.5)).join('')],
    ['rings','Together',
      'M44 72.62A24 24 0 1 1 59.99 50A24 24 0 0 1 56 63.27M44 66.12A18 18 0 1 1 54 50A18 18 0 0 1 51 59.95M44 36.73A24 24 0 0 0 40 50A24 24 0 1 0 56 27.38M49 40.05A18 18 0 0 0 46 50A18 18 0 1 0 56 33.88'+star(48,16,1.1)+star(63,20,.65)+star(27,82,.6)],
    ['bear','Teddy bear',
      wings('M31 25C10 28 20 1 35 14L38 19M28 21Q24 14 31 16M32 46Q14 45 14 60Q15 72 30 60M37 52Q28 57 32 72M39 81Q42 85 50 85M49 56C31 42 35 70 49 58')+
      oval(50,34,23,20)+oval(50,41,10,7)+oval(50,38,3,1.7)+'M50 40V43M45 43Q47 46 50 43Q53 46 55 43'+
      oval(40,30,1.6)+oval(60,30,1.6)+oval(28,78,11,13)+oval(72,78,11,13)+oval(28,78,5,7)+oval(72,78,5,7)+oval(50,57,3)],
    ['dove','Dove',
      'M9 65Q27 65 40 57C31 46 21 33 21 12Q31 26 46 29Q59 33 61 45C62 27 78 26 81 37L92 41L81 44C78 68 61 77 38 71L19 85L19 75ZM29 35Q34 43 45 45M24 23Q35 35 46 36M39 57Q48 63 58 54M39 26Q47 15 64 12Q55 23 54 32M19 75L30 71'+
      oval(74,36,1.4)+'M89 42Q85 56 91 69M86 56Q79 55 81 49Q86 50 86 56M87 62Q87 55 94 54Q95 60 87 62'],
    ['paw','Paw print',
      wings('M50 44C36 44 23 66 24 75Q26 88 42 82Q47 80 50 80M25 54C12 54 4 33 16 31C27 29 36 51 25 54ZM40 38C29 41 22 17 33 13C46 10 52 34 40 38Z')+
      'M50 74C47 71 37 66 40 60Q44 54 50 61Q56 54 60 60C63 66 53 71 50 74Z'],
    ['diamond','Solitaire',
      'M29 24L39 13H61L71 24L50 47ZM29 24H71M39 13L43 24L50 13L57 24L61 13M43 24L50 47L57 24M35 32A30 30 0 1 0 65 32M39 36A24 24 0 1 0 61 36'+
      star(16,33,.83)+star(82,22,1.05)+star(81,78,.65)],
    ['flutes','Champagne toast',
      wings('M27 21L49 28C45 42 39 61 28 57C17 54 22 36 27 21ZM28 57L20 79M11 76L29 82M23 37Q30 34 35 39Q39 42 45 40M26 44Q24 50 28 53M44 19L40 11')+
      'M50 17V7'+star(14,22,.8)+star(86,22,.8)+oval(31,32,1.4)+oval(69,32,1.4)],
    ['crib','Rocking cradle',
      'M11 49H89Q87 76 50 76Q13 76 11 49ZM12 56H88M24 49Q24 21 51 15L51 49M24 49Q30 33 51 29M24 49Q35 41 51 40M12 79Q50 98 88 79M34 75L30 85M66 75L70 85'+
      'M50 71C47 68 41 65 44 61Q47 58 50 62Q53 58 56 61C59 65 53 68 50 71Z'+star(72,28,1.16)+star(83,40,.58)+star(62,15,.53)],
    ['baptism','Baptismal font',
      'M15 54H85Q77 73 50 73Q23 73 15 54ZM20 61H80M44 73Q44 82 32 85L32 89H68L68 85Q56 82 56 73M50 9V39M40 19H60M22 46Q29 41 36 46T50 46T64 46T78 46'+
      wings('M33 26C32 29 24 35 30 38C36 41 39 36 33 26Z')],
    ['chalice','Chalice and host',
      oval(50,23,14)+'M50 14V32M43 21H57M30 43H70Q68 65 50 65Q32 65 30 43ZM31 49H69M47 65V79L34 85V89H66V85L53 79V65M44 72H56'+
      wings('M30 23L21 23M32 33L24 37M32 14L27 10M32 78Q17 66 16 48M17 57Q8 56 9 49Q15 50 17 57M21 65Q26 57 21 54Q19 58 21 65M25 71Q16 72 14 64Q20 64 25 71')],
    ['cap','Mortarboard',
      'M6 38L50 18L94 38L50 58ZM22 46V66Q50 87 78 66V46M22 59Q50 80 78 59M46 38L14 44V66M14 71L10 83H18ZM28 35L50 25L60 30'+
      oval(50,38,4,2)+oval(14,68,2.4)+star(81,20,.82)],
    ['book','Open book',
      wings('M50 33Q35 19 14 23L14 74Q36 70 50 81M14 30L8 30L8 81Q26 77 50 85M22 35Q32 34 43 40M22 43Q32 42 43 48M22 51Q32 50 43 56M22 59Q32 58 39 63')+
      'M50 33V81M71 23V45L76 40L80 44V23'+star(50,17,1.1)],
    ['briefcase','Portfolio',
      'M17 29H83Q89 29 89 35V74Q89 80 83 80H17Q11 80 11 74V35Q11 29 17 29ZM35 29V21Q35 16 41 16H59Q65 16 65 21V29M41 29V22H59V29M11 39Q11 53 44 54M89 39Q89 53 56 54M44 48H56V61H44ZM48 53H52M19 54V79M81 54V79M24 71H36'],
    ['chair','Deck chair',
      'M9 34L43 24L60 60L30 69ZM17 32L37 67M26 29L45 64M34 27L52 62M30 69L59 78L88 65L60 60M59 78L63 88M33 70L25 84M87 65L76 82M55 57L74 43M74 43L49 47M19 54L39 53L54 63M47 60L40 83'+
      oval(73,24,10)+'M73 9V5M87 24H93M58 24H53M84 13L88 9M62 13L58 9M84 35L88 39'],
    ['passport','Passport',
      'M23 13H72Q79 13 79 20V80Q79 87 72 87H23Q18 87 18 82V18Q18 13 23 13ZM25 13V87M41 24H63M41 77H63'+
      oval(52,50,19)+oval(52,50,9,19)+'M33 50H71M36 40Q52 45 68 40M36 60Q52 55 68 60'],
    ['candle','Remembrance',
      'M33 43Q50 37 67 43V78Q50 84 33 78ZM33 43Q41 48 43 51V59Q47 66 51 59V52Q51 49 56 48Q65 48 67 43M50 44V35M50 35C34 32 48 18 53 9C54 17 66 33 50 35ZM50 35Q45 30 51 24M25 78Q10 81 24 86Q50 94 76 86Q90 81 75 78'+
      wings('M34 24L25 21M36 32L29 34M39 16L35 11')],
    ['laurels','Laurel wreath',
      wings('M65 92C28 81 10 54 28 20M24 30C21 19 30 10 38 9Q36 22 24 30M21 42Q9 37 12 23Q20 27 21 42M22 48Q22 32 34 30Q33 41 22 48M23 57Q11 56 7 43Q18 45 23 57M28 66Q20 52 33 46Q35 56 28 66M34 73Q21 76 13 64Q28 63 34 73M43 81Q30 73 38 61Q45 68 43 81M48 84Q39 91 28 83Q37 79 48 84')+
      'M50 23L54 35L66 35L56 43L60 55L50 48L40 55L44 43L34 35L46 35Z'],
    ['balloons','Party balloons',
      oval(50,29,17,22)+'M50 51L46 56H54ZM32 26Q8 18 9 43Q12 64 30 63Q40 61 41 48M68 26Q92 18 91 43Q88 64 70 63Q60 61 59 48M30 63L29 70L36 68ZM70 63L71 70L64 68ZM33 69Q48 74 49 92M67 69Q52 74 51 92M50 56Q45 62 50 69T50 84M39 26Q40 18 46 15M15 42Q14 34 21 31M74 30Q81 29 85 38'],
    ['fireworks','Fireworks',
      'M33 87Q42 55 58 45M41 87Q53 74 75 71M27 86Q30 66 17 58M56 52Q66 48 72 56M44 51Q41 35 33 33M30 73Q20 61 10 69'+
      [[64,38,27],[24,28,16],[81,72,11]].map(([x,y,r])=>
        star(x,y,r/28)+Array.from({length:12},(_,i)=>{
          const a=i*Math.PI/6;
          const point=m=>[(x+Math.sin(a)*m).toFixed(2),(y+Math.cos(a)*m).toFixed(2)].join(' ');
          return 'M'+point(r*.43)+'L'+point(r*(i%2?.77:1));
        }).join('')).join('')+star(12,48,.65)+star(62,81,.8)],
    ['lantern','Red lantern',
      oval(50,44,35,27)+oval(50,44,23,27)+oval(50,44,9,27)+
      'M50 6V11M35 17H65V11H35ZM35 71H65V77H35ZM44 77V89L50 93L56 89V77M50 93V77M17 36Q49 41 83 36M17 52Q49 47 83 52'],
    ['clover','Shamrock',
      'M48 51C45 43 23 25 37 15Q45 10 50 19Q55 10 63 15C77 25 55 43 52 51C63 44 77 30 88 42Q95 53 84 58Q90 69 80 73Q66 81 53 55C52 66 60 79 68 83L62 88Q48 74 49 55C34 82 18 78 14 67Q12 60 18 57C6 56 6 39 19 37Q31 34 48 51ZM50 28V50M27 55L47 53M53 53L74 56'],
    ['rabbit','Spring rabbit',
      'M31 49C6 19 19 1 31 16Q40 27 41 43Q47 38 55 42C54 23 69 1 77 13Q85 24 65 48C82 65 71 87 49 87C27 87 15 65 31 49ZM34 40Q30 26 24 22M61 40Q66 25 72 20M45 67Q50 63 55 67L50 71ZM50 71Q44 78 40 73M50 71Q55 78 60 73M34 67L12 63M34 72L13 75M64 67L86 63M64 72L85 75'+
      oval(37,59,1.8)+oval(61,59,1.8)+star(85,44,.69)],
    ['seder','Seder plate',
      oval(50,50,41)+oval(50,50,36)+
      [[50,26],[71,38],[71,62],[50,74],[29,62],[29,38]].map(([x,y])=>oval(x,y,8)).join('')+
      'M50 37L61 56H39ZM50 63L39 44H61Z'],
    ['roses','Garden rose',
      'M50 91Q45 66 53 54M48 81Q49 63 74 62L84 59Q77 81 48 81ZM52 78L73 68M49 73Q41 53 15 56Q24 78 49 73ZM46 71L26 61M51 55Q22 51 24 22Q43 23 49 35M30 24Q35 12 53 13Q68 12 72 24M34 44Q41 26 78 23Q78 50 51 55M40 47Q60 47 71 27M39 22C42 13 68 17 63 24Q58 29 48 25Q42 21 55 21M34 30Q38 32 41 37'],
    ['bowtie','Bow tie',
      'M45 40H55Q59 40 59 44V56Q59 60 55 60H45Q41 60 41 56V44Q41 40 45 40Z'+
      wings('M41 44Q12 20 9 28Q5 50 9 72Q12 80 41 56M14 30Q18 51 14 70M40 49Q32 43 23 42M41 52Q33 52 24 57M46 41L44 55')+star(50,20,.87)+star(50,80,.87)],
    ['pumpkin','Pumpkin',
      oval(50,57,14,28)+wings('M42 34Q22 20 20 53C19 72 28 88 41 80M28 34Q8 33 9 55Q10 77 30 78')+
      'M46 29Q46 20 38 14L47 10Q54 18 53 28M54 26Q57 14 66 17Q76 21 69 26Q65 28 63 23M57 29Q65 27 81 15Q66 9 57 29'],
    ['harvest','Wheat sheaf',
      wings('M61 91Q30 61 23 25M25 34Q14 29 18 16Q28 22 25 34M30 45Q29 32 37 27Q39 39 30 45M30 47Q17 46 12 34Q26 34 30 47M37 57Q31 46 43 41Q44 51 37 57M37 59Q20 60 19 49Q30 49 37 59M46 72Q28 75 27 64Q41 63 46 72M49 78Q36 75 32 82Q40 87 49 78')+
      'M50 78V31M50 32Q39 19 50 8Q61 19 50 32M50 49Q39 40 41 29Q49 34 50 43Q52 32 59 29Q61 40 50 49'],
    ['menorah','Hanukkah lights',
      'M50 23V80M33 88H67L57 80H43ZM46 76H54'+
      [12,22,32,42].map((x,i)=>'M'+x+' 34V40A'+(50-x)+' '+(34-i*9)+' 0 0 0 '+(100-x)+' 40V34').join('')+
      [12,22,32,42,50,58,68,78,88].map(x=>'M'+(x-3)+' '+(x===50?23:34)+'h6m-3 -4c-8 -2 -1 -9 0 -12c1 3 8 10 0 12Z').join('')],
    ['mosque','Crescent dome',
      'M10 83H90M30 83V51H70V83M32 51Q24 38 50 25Q76 38 68 51M30 58H70M42 83V72Q42 67 50 63Q58 67 58 72V83M50 25V20M53 8A7 7 0 1 0 58 17Q47 18 53 8Z'+
      wings('M14 83L14 40L23 40L23 83M11 40L26 40L26 35L11 35ZM14 35Q10 29 18 22Q26 29 23 35M18 22L18 17M18 48L18 54M18 62L18 68M23 67L30 67')+star(78,12,.54)],
    ['diya','Diwali lamp',
      'M12 53H88Q83 81 50 81Q17 81 12 53ZM15 61H85M34 81L30 87H70L66 81M51 53C26 46 46 23 55 10C51 28 80 43 51 53ZM50 53Q38 45 50 32Q62 44 50 53Z'+
      wings('M17 61Q25 77 34 61Q42 81 50 61M30 40L18 35M35 26L26 17M28 48L12 46')+star(77,28,.76)],
    ['kinara','Kwanzaa candles',
      'M9 62H91V69H9ZM43 69L38 78L27 82V87H73V82L62 78L57 69M20 69L28 74L36 69M64 69L72 74L80 69'+
      [14,26,38,50,62,74,86].map(x=>{
        const y=22+Math.abs(50-x)*.47;
        return 'M'+(x-4)+' 62V'+y+'h8V62m-8 -7l8 -7M'+x+' '+(y-3)+'c-8 -3 -1 -9 0 -12c1 3 8 9 0 12Z';
      }).join('')],
    ['rainbow','Crayon rainbow',
      'M9 65A41 41 0 0 1 91 65M16 62A34 34 0 0 1 84 62M23 63A27 27 0 0 1 77 63M30 65A20 20 0 0 1 70 65'+
      'M11 79C1 79 4 66 12 67C15 56 31 58 32 69C41 68 42 79 34 79ZM66 79C58 79 59 68 68 69C69 58 85 56 88 67C96 66 99 79 89 79Z'+star(50,59)+star(17,25,.75)+star(78,16,.8)],
    ['pencil','Pencil',
      'M17 66L67 16Q71 12 75 16L84 25Q88 29 84 33L34 83L10 90ZM17 66L25 68L32 75L34 83M25 68L65 28M32 75L72 35M58 25L75 42M63 20L80 37M14 80L20 86M40 89C61 74 75 96 89 78'+star(25,33)+star(75,61,.8)],
    ['palette','Paint palette',
      'M50 12C26 12 9 30 9 52C9 76 30 90 50 88C67 86 66 74 60 68C53 61 59 54 68 55C81 57 94 52 89 37C84 21 68 12 50 12Z'+
      oval(25,48,5)+oval(37,32,5)+oval(56,27,5)+oval(74,38,5)+oval(32,66,5)+oval(48,70,6,8)],
    ['crayons','Crayons',[ [20,32],[44,12],[68,24] ].map(([x,y])=>
      'M'+x+' 85V'+(y+17)+'l6 -17h4l6 17V85ZM'+x+' '+(y+17)+'h16m-16 6h16M'+x+' 77h16m-16 -5h16'+oval(x+8,60,3,7)).join('')],
    ['scissors','Craft scissors',
      oval(28,74,13)+oval(72,74,13)+'M36 64L79 12Q82 30 56 57L64 64M44 57L36 68M64 68L21 12Q18 30 39 52M56 40L50 34'+oval(50,51,2.4)+star(82,48)+star(15,44,.7)],
    ['easel','Studio easel',
      'M18 22H82V69H18ZM12 69H88V75H12ZM45 22V12H55V22M27 75L21 89H30L36 75M64 75L70 89H79L73 75M25 61L42 40L57 57L65 48L76 61Z'+oval(64,35,6)+star(30,34,.7)],
  ].map(([id,name,path])=>({id,name,path}));
  const themes = [];
  function presets(category, items){
    items.forEach(([name,motif,color])=>themes.push({name,category,motif,color}));
  }
  presets('Life events',[
    ['Birthday','cake','rose'],
    ['Engagement','diamond','violet'],
    ['Wedding','rings','sage'],
    ['Anniversary','flutes','plum'],
    ['New baby','crib','denim'],
    ['Baby shower','bear','teal'],
    ['Baptism','baptism','navy'],
    ['First Communion','chalice','ochre'],
    ['New home','house','terracotta'],
    ['Graduation','cap','navy'],
    ['School days','book','forest'],
    ['New job','briefcase','denim'],
    ['Retirement','chair','teal'],
    ['Travel','passport','terracotta'],
    ['Thank you','envelope','rose'],
    ['In memory','candle','plum'],
    ['New pet','paw','cocoa'],
    ['Congratulations','laurels','sage'],
    ['Get well soon','butterfly','violet'],
    ['Celebration','balloons','red'],
  ]);
  presets('Holidays',[
    ['Christmas','tree','forest'],
    ['New Year','fireworks','navy'],
    ['Lunar New Year','lantern','red'],
    ['Valentine’s Day','heart','rose'],
    ['St. Patrick’s Day','clover','sage'],
    ['Easter','rabbit','violet'],
    ['Passover','seder','denim'],
    ['Mother’s Day','roses','plum'],
    ['Father’s Day','bowtie','teal'],
    ['Halloween','pumpkin','terracotta'],
    ['Thanksgiving','harvest','cocoa'],
    ['Hanukkah','menorah','navy'],
    ['Ramadan','moon','forest'],
    ['Eid','mosque','denim'],
    ['Diwali','diya','violet'],
    ['Kwanzaa','kinara','red'],
  ]);
  presets('Artwork',[
    ['First drawings','rainbow','rose'],
    ['School artwork','pencil','denim'],
    ['Paintings','palette','teal'],
    ['Preschool','crayons','ochre'],
    ['Arts & crafts','scissors','violet'],
    ['Little masterpieces','easel','plum'],
  ]);
  const starterAlbums = [
    {name:'Christmas cards',motif:'tree',color:'forest'},
    {name:'Birthday cards',motif:'cake',color:'rose'},
    {name:'Wedding cards',motif:'rings',color:'violet'},
    {name:'Family cards',motif:'house',color:'denim'},
    ...themes.filter(t=>t.category==='Artwork'),
  ];
  // Decorative plates for the first visit, in a 220 by 160 viewBox.
  const pink='#af5d66',cream='#fffaf0',sage='#617452',brass='#a67d3e';
  const illustration=(id,transform,stroke,fill='none',weight=1.6)=>
    [motifs.find(m=>m.id===id).path,stroke,fill,transform,weight];
  const twinkles=[star(28,38,.95)+star(206,66,.71)+star(159,20,.62)+oval(45,34,1.2)+oval(172,36,1.1)+oval(26,54,1.1),brass,'none','',1.25];
  const spots = {
    cards:[
      [oval(110,80,74),'none','#f8e6db'],
      illustration('sprig','translate(118 45) rotate(13 50 50)',sage,'#e4e6d5',1.3),
      illustration('sprig','translate(92 45) scale(-.87 .87) rotate(14 50 50)',sage,'#e4e6d5',1.5),
      ['M50 72L110 26L170 72L170 137L50 137Z','#af7a63','#e8b3a5'],
      ['M62 88L66 37L145 43L141 92','#b28b60','#f2d89e'],
      ['M75 91L69 27L148 20L155 92L110 116Z','#93674e',cream],
      illustration('heart','translate(78 30) scale(.64)',pink,'none',2.2),
      ['M50 72L110 108L170 72V137H50ZM50 137L96 100M170 137L124 100','#af7a63','#f8cfbc'],
      [oval(110,108,11),pink,'#bc6d71'],[oval(110,108,8),'#f8cfbc','none','',1.1],
      ['M110 112C102 107 108 103 110 107C112 103 118 107 110 112Z',cream,cream,'',.7],twinkles,
    ],
    people:[
      [oval(110,80,74),'none','#ebeddf'],
      [oval(112,140,51,3),'none','#d7d9c7'],
      illustration('sprig','translate(194 86) rotate(8) scale(-.66 .66)',sage,'#d7e1c7',1.95),
      illustration('sprig','translate(26 86) rotate(-8) scale(.66)',sage,'#d7e1c7',1.95),
      illustration('dove','translate(12 33) scale(1.05)',sage,cream,1.45),
      illustration('dove','translate(208 33) scale(-1.05 1.05)',sage,cream,1.45),
      ['M110 50C100 42 89 35 96 27C101 22 107 26 110 31C113 26 119 22 124 27C131 35 120 42 110 50Z',pink,'#d99694'],
      ['M101 33Q101 29 104 30',cream,'none'],twinkles,
    ],
  };
  return {motifs,colors,gold,themes,starterAlbums,spots};
});
