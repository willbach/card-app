;(()=>{
const shapes={
 trash:'M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7',
 zoom:'M18 10a8 8 0 1 1-16 0 8 8 0 1 1 16 0M16 16l6 6M6 10h8M10 6v8',
 crop:'M6 2v14a2 2 0 0 0 2 2h14M2 6h14a2 2 0 0 1 2 2v14M21 3l-9 9',
 rotate:'M20 3v6h-6 M20 9a9 9 0 1 0 0 7',
 back:'M15 5l-7 7 7 7',close:'M5 5l14 14m0-14L5 19',yes:'M4 13l5 5L20 6',
 cloud:'M6 19a5 5 0 010-10 7 7 0 0113 1 4.5 4.5 0 01-1 9H6 M8 12l3 3 5-6',
 gallery:'M3 4h18v16H3z M3 16l5-5 5 5 3-3 5 5 M15 8a1 1 0 112 0 1 1 0 11-2 0',
 camera:'M3 7h4l2-3h6l2 3h4v13H3z M8 13a4 4 0 108 0 4 4 0 10-8 0',
 pencil:'M4 20l5-1L21 7l-4-4L5 15z M14 6l4 4',
 scan:'M3 8V3h5m8 0h5v5m0 8v5h-5m-8 0H3v-5M2 12h20'
}
const svg=name=>'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+shapes[name]+'"/></svg>'
const css=`
.fks:has(.foldDesk){padding:10px 4% 14px;gap:clamp(5px,1.3dvh,15px)}
.fks .foldDesk{display:grid;grid-template:100% / 100%;place-items:center;container-type:size;flex:1;min-height:180px;background:#423b36;border-radius:16px;box-shadow:inset 0 0 22px #24191166}
.fks .foldFrame{position:relative;touch-action:none}
.fks .foldFrame canvas,.fks .foldFrame>svg{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}
.fks .foldFrame>svg path{vector-effect:non-scaling-stroke;stroke-width:2px;stroke:#fff9e6;fill:none;filter:drop-shadow(0 1px 2px #321c1388)}
.fks .foldFrame>svg path:first-child{fill:#130f0a88;stroke:none;filter:none}
.fks .foldFrame>svg path:nth-child(3){stroke:#ffd76b;stroke-width:3px;filter:drop-shadow(0 0 1px #563604)}
.fks .foldFrame>svg path:last-child{pointer-events:stroke;stroke:transparent;stroke-width:36px;cursor:move;filter:none;touch-action:none}
.fks .foldFrame button{position:absolute;transform:translate(-50%,-50%);width:44px;height:44px;touch-action:none;cursor:grab}
.fks .foldFrame button:before{content:'';width:16px;height:16px;background:#fff9ea;border-radius:50%;border:2px solid #6c5749;box-shadow:0 1px 4px #2c110e66}
.fks .foldFrame button.crease:before{background:#ffda74;width:21px;height:21px;border-color:#78500e}
.fks .foldFrame button.slider:before{width:30px;height:30px}
.fks .foldFrame button.slider svg{position:absolute;width:18px;height:18px;color:#523612}
.fks .foldFrame button.slider.vertical svg{transform:rotate(90deg)}
.fks .foldBar,.fks .foldTools{display:flex;align-items:center;justify-content:space-between;color:var(--accent);font-size:.96em}
.fks .foldTools button{gap:4px;padding-inline:6px}
.fks .foldTools svg{width:1.15em;height:1.15em}
.fks .foldIntro h2{font-size:1.97em}
.fks .foldIntro p{font-size:.95em;line-height:1.35;margin-top:.32em;color:#664739}
.fks .foldBar button{padding-inline:6px}
.fks .pair.splitActions .btt{width:auto;flex:1}
.fks .foldBar button:last-child{font-weight:650}
@media(orientation:landscape) and (max-height:540px){
 #app[data-active=scan]:has(.foldDesk){width:min(100%,960px);height:100dvh;top:0;transform:none;border-radius:0}
 .fks:has(.foldDesk){display:grid;grid-template-columns:55% 1fr;grid-template-rows:auto 1fr auto auto;gap:7px 12px;align-items:center;padding:8px 12px;font-size:clamp(14px,2.4vw,17px)}
 .fks .foldDesk{grid-area:1/1/-1/2;align-self:stretch}
 .fks .foldTools button{padding-inline:1px;font-size:.95em}
 .fks .foldIntro h2{font-size:1.8em}
 .fks .foldIntro p{line-height:1.26}
}
.fks{position:relative;display:flex;flex-direction:column;align-items:stretch;text-align:center;min-height:100%;padding:max(15px,env(safe-area-inset-top)) 5% max(17px,env(safe-area-inset-bottom));gap:clamp(10px,2dvh,22px);font:500 clamp(15px,4.2vw,18px)/1.22 Body,sans-serif;color:#3b261e}
.fks img{display:block;max-width:100%;pointer-events:none}
.fks h2{font:600 2.26em/1.05 Keepsake,Georgia,serif;letter-spacing:-.03em}
.fks .sub{font:italic 550 1.36em/1.12 Keepsake,Georgia,serif;margin-top:.18em}
.fks .sbar{display:flex;align-items:center;justify-content:center;position:relative;min-height:49px;gap:.29em;font:600 1.95em/1 Keepsake,Georgia,serif;letter-spacing:-.04em}
.fks .sbar img{width:1.28em;border-radius:22%}
.fks .sbar i{color:#b76b70}
.fks .sbar button{position:absolute;left:-.3em;font:500 22px Body}
.fks .sg{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;flex:auto;align-content:center}
.fks .tile{border:1.5px solid transparent;border-radius:15px;display:flex;flex-direction:column;gap:10px;background:linear-gradient(125deg,#f6e8df,#fbefe8);padding:10px 0;position:relative;min-width:0}
.fks .tile[aria-pressed=true]{border-color:var(--accent);background:var(--accent-soft);box-shadow:0 0 0 1px var(--accent)}
.fks .ok{display:grid;place-items:center;position:absolute;top:7px;right:7px;background:var(--accent);color:white;border-radius:50%;width:24px;height:24px}
.fks .ok svg{width:18px}
.fks .illus{height:clamp(75px,16.9dvh,170px);display:grid;place-items:center}
.fks .illus img{height:100%;width:100%;object-fit:contain;background:#fbd9d1;position:absolute;inset:0;box-shadow:0 3px 7px #5432213b}
.fks .illus span{display:block;position:relative;height:90%;aspect-ratio:3/4;transform:rotate(-5deg)}
.fks .folded span:before,.fks .top span:before{content:'';position:absolute;inset:0;transform-origin:left;transform:skewY(7deg) scaleX(1.2);background:linear-gradient(105deg,#af9382,#eadcd1);box-shadow:0 3px 6px #54322121}
.fks .top span{height:56%;aspect-ratio:1.4;transform:perspective(190px) rotateX(27deg)}
.fks .top span:before{transform-origin:top;transform:skewX(17deg) scaleX(.9)}
.fks .illus.postcard{width:100%;container-type:inline-size}
.fks .postcard span{transform:rotate(-5deg);height:min(63%,53cqw);aspect-ratio:3/2}
.fks.camera .sample.postcardGuide{width:min(90cqw,129cqh);aspect-ratio:3/2;padding:0}
.fks.camera .sample.postcardGuide:after{inset:-6px}
.fks.camera .postcardGuide img{display:block}
.fks .photo span img{border:5px solid white;border-bottom-width:13px}
.fks .batch{display:flex;justify-content:space-between;text-align:left;border-block:1px solid #45322b24;padding:13px 5px}
.fks small{display:block;font:450 .82em/1.4 Body,sans-serif;opacity:.85}
.fks .sw{background:#decdc1;border-radius:25px;padding:3px;width:51px;flex:none}
.fks .sw:before{content:'';display:block;width:24px;height:24px;background:white;border-radius:50%;box-shadow:0 1px 5px #36160638}
.fks [aria-checked=true] .sw{background:var(--accent)}
.fks [aria-checked=true] .sw:before{margin-left:auto}
.fks .btt{width:100%;border-radius:50px;min-height:clamp(46px,6.6dvh,61px);border:1.3px solid var(--accent);color:var(--accent);font-size:1.1em}
.fks .primary{color:white;background:var(--accent);border:0}
.fks button:active{filter:brightness(.93)}
.fks .pair{display:flex;gap:.6em}
.fks [data-do=organize]{font-size:.94em;min-height:42px}
@media(max-height:645px){.fks:has(.review) .sub,.fks:has(.review)>small{display:none}.fks:has(.review) .review .portrait{height:74px}}
.fks .review{display:grid;align-content:start;justify-items:center;gap:4px;min-width:0}
.fks .review .retake{display:flex;flex-direction:column;gap:4px;width:100%;font-size:.87em}
.fks .review .portrait{height:clamp(84px,calc(31dvh - 100px),195px);width:100%;position:relative;container-type:size}
.fks .review img{border-radius:4px;box-shadow:0 3px 9px #42251a33;height:auto;width:auto;max-height:100%;max-width:100%;position:absolute;top:50%;left:50%;transform:translate(-50%,-50%) rotate(var(--angle,0deg))}
.fks .review img.side{max-width:100cqh;max-height:100cqw}
.fks .review .rotate{min-width:54px;color:var(--accent);border:1px solid var(--accent);border-radius:22px;gap:3px;font-size:.86em;padding-inline:7px;min-height:44px}
.fks .pair.tools{gap:4px}
.fks .review .applied{background:var(--accent-soft)}
.fks .review .move{display:flex;align-items:center;color:var(--accent-deep);background:var(--accent-soft);border-radius:22px}
.fks .move button{font-size:20px;line-height:1}
.fks .move button:disabled{opacity:.27}
.fks .tile.wideChoice{grid-column:1/-1;flex-direction:row;gap:14px;font-size:.97em}
.fks .tile.wideChoice small{text-align:left;font-size:.8em;margin-top:3px}
.fks .tile.wideChoice .illus{height:55px}
.fks .invitation span{box-shadow:4px 2px 0 #f1e0c3,8px 4px 0 #e7afac}
.fks .insertTools{font-size:.92em;align-items:center;justify-content:center;gap:10px}
.fks .insertTools button{width:auto;padding-inline:14px;min-height:44px;font-size:1.04em}
.fks .insertTools span{max-width:52%;text-align:left;color:#725b50;font-size:.89em}
@media(max-width:350px){.fks .review .rotate{padding-inline:6px}.fks .tile.wideChoice{gap:9px;font-size:.9em}}
.fks .review .rotate:active{background:var(--accent-soft)}
.fks .review .retake span{display:flex;align-items:center;gap:5px}
.fks .review svg{width:1.13em;height:1.13em}
.fks:has(.review){gap:8px;padding-block:max(8px,env(safe-area-inset-top)) max(8px,env(safe-area-inset-bottom))}
.fks:has(.review) .sg{gap:7px}
.fks:has(.review) .sub{font-size:1.05em}
@media(max-height:710px){.fks:has(.review) .sbar{position:absolute;left:4%;top:3px}.fks:has(.review) .sbar img,.fks:has(.review) .sbar span{display:none}.fks:has(.review) h2{font-size:1.55em}.fks:has(.review) .sub{font-size:1em}.fks:has(.review){gap:6px}}
.fks .success{display:grid;justify-items:center;align-content:center;gap:1em;flex:1}
.fks .success>svg{color:var(--accent);width:3.3em;height:3.3em}
.fks .success img{width:auto;height:auto;max-height:clamp(115px,31dvh,340px);box-shadow:0px 8px 18px #3b261e33;margin:4px 0;object-fit:contain}
.fks .lens{height:clamp(410px,65dvh,690px);display:grid;place-items:center;position:relative;overflow:hidden;background:repeating-linear-gradient(2deg,#683d190d,#64401e2e 1px,transparent 4px),repeating-linear-gradient(178deg,#915f37 0,#bb895c 8px,#a06d41 24px,#966742 25px,#b17f54 53px);box-shadow:inset 0 0 45px #1206015e}
.fks .lens{background-image:linear-gradient(125deg,#2c100020,#29160032),url('wood.jpg');background-size:cover,cover}
.fks .editfields{display:flex;gap:.5em;text-align:left;font-size:.85em}
.fks .editfields>label,.fks .editfields>div{min-width:0;flex:1}
.fks .editfields .quickName{position:relative;margin-top:5px}
.fks .editfields .quickName input{margin-top:0;padding-right:36px;text-overflow:ellipsis}
.fks .editfields .quickName .senderChoices{width:calc(200% + .5em);font-size:1em}
.fks .editfields .quickName .senderChoices.above{bottom:calc(100% + 1.22em + 10px)}
.fks .editfields .quickName [role=option]{font:500 16px Body}
.fks .editfields input{display:block;width:100%;height:46px;margin-top:5px;font:400 16px Body;padding:9px 10px;background:#fffcf6;color:#3b261e;border:1px solid #aa9788;border-radius:10px;user-select:text;-webkit-user-select:text}
.fks .who,.fks .sub{overflow-wrap:anywhere}
.fks .sample{width:min(77%,35dvh);min-width:180px;position:relative;padding:7px;aspect-ratio:3/4}
.fks .sample:after{content:'';position:absolute;inset:0;border:3px solid white;border-radius:9px;clip-path:polygon(0 0,10% 0,10% 10%,90% 10%,90% 0,100% 0,100% 10%,90% 10%,90% 90%,100% 90%,100% 100%,90% 100%,90% 90%,10% 90%,10% 100%,0 100%,0 90%,10% 90%,10% 10%,0 10%)}
.fks .sample img{width:100%;box-shadow:0 4px 12px #23100688}
.fks.camera{background:radial-gradient(ellipse,#694736,#30201c);color:#fffaf6;padding-inline:0;gap:10px;justify-content:center}
.fks.camera button{color:inherit}
.fks.camera .sbar{font-size:1.8em;display:block}
.fks.camera .sbar button{left:10px}
.fks.camera .sbar small{font-size:.52em;letter-spacing:0;margin-top:3px}
.fks .controls{display:grid;grid-template-columns:1.35fr 1fr;gap:10px;padding:8px 5% 0}
.fks .controls button{min-height:clamp(50px,7dvh,61px);gap:.48em;border-radius:32px;font-size:1.04em;border:1px solid #fff9}
.fks .controls [data-do=camera]{font-weight:650;background:var(--accent);color:white;border-color:#fff8ee}
.fks .exampleLabel{font-size:.77em;letter-spacing:.115em;text-transform:uppercase;color:#fff4ea;margin:3px 0}
.fks .sample{pointer-events:none}
.fks .skipBack{align-self:center;justify-self:center;min-height:44px;background:#fff2df1b;border:1px solid #fff9;border-radius:26px;padding:0 22px;font-weight:600}
.fks.camera .sbar:has(+.strip+.skipBack){font-size:1.55em}
.fks .scanMode{display:flex;align-self:center;gap:3px;border-radius:28px;background:#ffffff20;padding:3px;width:89%}
.fks .scanMode button{flex:1;font-size:.95em;border-radius:25px}
.fks .scanMode [aria-pressed=true]{background:var(--accent);color:white;box-shadow:0 0 0 1px #fff8ee}
.fks.camera .sample.openGuide{width:min(87cqw,84cqh);aspect-ratio:3/2;display:grid;grid-template-columns:1fr 1fr}
.fks.camera .sample.openGuide.topGuide{width:min(56cqw,55cqh);aspect-ratio:2/3;grid-template-columns:1fr;grid-template-rows:1fr 1fr}
.fks .openGuide span{position:relative;overflow:hidden;background:#faeeda}
.fks .openGuide img{position:absolute;height:100%;width:100%;object-fit:contain;box-shadow:none}
.fks .openGuide span:after{content:'';position:absolute;inset:0;background:linear-gradient(to left,#3919045e,transparent 11%)}
.fks .openGuide span+span:after{transform:rotate(180deg)}
.fks .openGuide.topGuide span:after{background:linear-gradient(to top,#3919045e,transparent 11%)}
.fks .splitPages{display:grid;grid-template-columns:1fr 1fr;gap:9px;align-items:center;margin:auto 0;padding:16px 10px 12px;border-radius:14px;background:#eee3d7}
.fks .splitPages.topGuide{grid-template-columns:1fr;padding-block:12px}
.fks .splitPages img{width:100%;height:auto;max-height:49dvh;object-fit:contain;filter:drop-shadow(0 3px 4px #4e322636)}
.fks .splitPages.topGuide img{height:clamp(85px,calc(46dvh - 151px),263px)}
.fks .splitPages small{margin-top:8px}
.fks .splitPages.topGuide small{margin-top:4px}
.fks .splitPages+div{font-size:.94em;line-height:1.45;color:#664739}
.fks .splitActions button:first-child{width:65%}
.fks .splitActions button{font-size:1.02em}
.fks:has(.splitPages){gap:clamp(8px,2dvh,16px)}
@media(max-height:630px){.fks.camera:has(.scanMode){gap:4px}.fks.camera:has(.scanMode) .notice small{display:none}.fks:has(.splitPages) .sub{display:none}}

.fks .controls button:disabled{opacity:.55}
.fks .strip{display:flex;justify-content:center;gap:5px}
.fks .strip i{height:4px;width:32px;border-radius:10px;background:#fff5}
.fks .strip i.on{background:#fffaf6}
.fks .notice{font:450 .85em/1.3 Body,sans-serif;padding-inline:10px}
.fks .who{font:600 1.65em/1.1 Keepsake,Georgia,serif}
@media(max-height:700px){.fks{gap:9px}.fks .sbar{font-size:1.7em;min-height:44px}.fks h2{font-size:1.98em}.fks .tile{gap:4px;padding-block:6px}.fks .batch{padding:9px 2px}.fks .lens{height:55dvh;min-height:252px}.fks .sample{width:min(69%,31dvh)}.fks .success{gap:.5em}.fks .success img{height:24dvh}}
.fks .editNote{font-size:.85em;color:#ffebdb;line-height:1.25}
.fks.camera .notice{font-size:.93em;line-height:1.34}
.fks.camera .notice strong{display:block;color:#ffedc8;font-weight:650;margin-bottom:3px}
.fks .pairSpin{color:var(--accent);border:1px solid var(--accent);border-radius:28px;min-height:44px;padding-inline:16px;align-self:center}
.fks .defer{border-top:0;padding:5px 5px 12px 18px;font-size:.95em}
.fks:has(.defer){gap:clamp(5px,1dvh,11px)}
.fks:has(.defer) .illus:not(.invitation){height:clamp(54px,calc(19dvh - 45px),165px)}
@media(max-height:700px){.fks:has(.defer) .batch{padding:3px}.fks:has(.defer) .batch small{display:none}.fks:has(.defer) .illus:not(.invitation){height:60px}}
.fks .sbar .pauseScan,.fks.camera .sbar .pauseScan{left:auto;right:0;top:0;font:600 14px Body;color:var(--accent);padding-inline:3px;letter-spacing:normal}
.fks.camera .sbar .pauseScan{right:7px;color:#ffefe2}
.fks:not(.camera) .sbar:has(.pauseScan){position:relative;inset:auto;justify-content:start;padding-left:44px}
.fks:not(.camera) .sbar:has(.pauseScan) img,.fks:not(.camera) .sbar:has(.pauseScan) span{display:block}
@media(max-width:365px){.fks:not(.camera) .sbar:has(.pauseScan) span{font-size:.85em}.fks.camera .sbar:has(.pauseScan){font-size:1.55em}}
.fks .batchStatus{font-size:.92em;color:var(--accent);line-height:1.35}
.fks .batchActions .btt{font-size:1em}
.fks .splitLinks button{flex:1;color:var(--accent)}
.fks .checkFailed{font-size:1.78em}
.fks:has(.splitPages) .splitPages+div{font-size:.9em}
.fks .splitPages.topGuide img{height:clamp(74px,calc(46dvh - 163px),256px)}
.fks:has(.fallback){gap:9px}
.fks .fallback{display:block;flex:none}
.fks .fallback h2{font-size:1.72em}
.fks .pairWorking{display:grid;align-content:center;flex:1;gap:14px}

.fks.camera{height:100%;min-height:470px;gap:7px}
.fks.camera .lens{height:auto;min-height:130px;flex:1;container-type:size}
.fks.camera .notice{max-width:95%;align-self:center;text-wrap:balance}.fks.camera .notice small{display:block;color:#ffefe2;font-size:.88em;margin-top:5px}.fks.camera .sample{min-width:0;width:min(66cqw,68cqh);}
.fks .previewHead{display:grid;grid-template-columns:52px auto 52px;align-items:center}
.fks .previewHead .faceTitle{font-size:1.75em}
.fks .previewHead .captureBack{width:44px;height:44px;border-radius:50%;background:var(--accent-soft);color:var(--accent-deep)}
.fks .captureBack svg{width:25px;height:25px;stroke-width:2}
.fks .previewHead small{font-size:.87em;color:#6b5b4c}
.fks .photoZoom{touch-action:none;cursor:zoom-in}
.fks .photoZoom[aria-pressed=true]{cursor:grab}
.fks .zoomBar{display:flex;align-items:center;justify-content:center;gap:14px;color:var(--accent)}
.fks .zoomBar button{font-size:1.5em;border:1px solid var(--accent);border-radius:50%}
.fks .zoomBar button:disabled{opacity:.42}
.fks .zoomBar span{min-width:9em;font-size:.95em}
.fks .faceTitle{font:600 2em Keepsake,serif}
.fks:has(.confirmPhoto){height:100%;min-height:407px}
.fks .confirmPhoto{position:relative;flex:1;container-type:size;background:#342821;display:grid;place-items:center;overflow:hidden;border-radius:12px}
.fks .confirmPhoto img{position:absolute;width:100%;height:100%;object-fit:contain;transform:rotate(var(--angle))}
.fks .confirmPhoto img.side{max-width:none;width:100cqh;height:100cqw}
.fks:has(.confirmPhoto) .pair button{font-size:1em;gap:.45em}
@media(max-height:660px){.fks:has(.wideChoice){gap:6px;padding-block:6px}.fks:has(.wideChoice) .sub{display:none}.fks:has(.wideChoice) .illus{height:65px}.fks:has(.wideChoice) .wideChoice .illus{height:38px}.fks:has(.wideChoice) .sg{gap:7px}.fks:has(.wideChoice) .batch{padding:5px}}
.fks:has(.review) .review .portrait{height:clamp(74px,calc(31dvh - 128px),173px)}
.fks:has(.move) .review .portrait{height:clamp(86px,calc(26dvh - 121px),144px)}
.fks .savedActions{position:sticky;bottom:-8px;background:linear-gradient(transparent,#fcf6ef 15%,#fcf6ef);padding:16px 0 10px;z-index:2}
.fks .savedActions .btt{font-size:1em}
.fks .retakeFace{color:#8c4548;gap:.45em;font-size:.92em;min-height:42px}
.fks:has(.savedActions) .review{gap:2px}
.fks:has(.savedActions) .sg{gap:16px 7px}
.fks:has(.savedActions) .sub{display:block;font:500 .92em/1.35 Body,sans-serif;margin:5px auto;max-width:90%;text-wrap:balance}
.fks:has(.savedActions) .review .portrait{height:clamp(96px,calc(31dvh - 106px),195px)}
.fks .postSave .btt{font-size:.98em;gap:.4em}
.fks .resume{background:#e8ebdd;border:0;font-size:1em;gap:.45em;font-weight:650}
.fks .resume small{font-weight:500;display:inline;margin:0;font-size:.86em}
.fks .discard{display:flex;flex-direction:column;justify-content:center;flex:1;align-items:center;gap:1em}
.fks .discard p{line-height:1.45;max-width:19em;margin-bottom:1em}
.fks .deletePhoto{color:#943f48;gap:.45em;font-size:.95em;align-self:center}
.fks:has(.deletePhoto){gap:clamp(4px,1.1dvh,12px);padding-bottom:max(6px,env(safe-area-inset-bottom))}
.fks .deletePhoto svg{width:1.26em;height:1.26em}
.fks .sbar .undoDelete{font-size:14px;left:9px;padding-inline:8px;border:1px solid #fff9;border-radius:20px;min-height:44px}
.fks.camera .sbar:has(.undoDelete){padding-left:105px;padding-right:10px;font-size:1.57em}
.fks.camera .sbar:has(.undoDelete) small{font-size:.6em}
.fks .discard h2{font-size:2em}
.fks .discard [data-do=discard]{color:#923e44;border:0}
.fks:has(.resume){gap:clamp(6px,1.3dvh,12px)}
.fks:has(.resume) .illus:not(.invitation){height:clamp(55px,calc(19dvh - 60px),139px)}
.fks:has(.resume) .sub{display:none}
@media(max-height:600px){.fks:has(.resume) .sbar img,.fks:has(.resume) .sbar span{display:none}.fks:has(.resume) .sbar{position:absolute;left:4%;top:2px}.fks:has(.resume) h2{font-size:1.75em}}
@media(max-width:350px){.fks .illus span{max-height:105px}}
@media(orientation:landscape) and (max-height:540px){
 #app[data-active=scan]:has(.camera,.confirmPhoto,.splitPages){width:min(100%,960px);height:100dvh;top:0;transform:none;border-radius:0}
 .fks:has(.batchActions) .sg{grid-template-columns:repeat(3,minmax(0,1fr));font-size:.86em}
 .fks:has(.batchActions) .wideChoice{grid-column:2/-1}
 .fks:has(.batchActions) .illus:not(.invitation){height:clamp(42px,calc(34dvh - 75px),82px)}
 .fks:has(.batchActions) .sbar{position:absolute;left:4%;top:2px}
 .fks:has(.batchActions) .sbar :is(img,span){display:none}
 .fks:has(.batchActions) .ok{top:3px;right:3px;width:19px;height:19px}
 .fks.camera,.fks:has(.confirmPhoto),.fks:has(.splitPages){display:grid;grid-template-columns:48% 1fr;grid-template-rows:auto auto 1fr auto;align-items:center;min-height:292px;height:100%;padding:8px max(11px,env(safe-area-inset-right)) 8px max(11px,env(safe-area-inset-left));gap:7px 12px;font-size:clamp(14px,2.1vw,18px)}
 .fks.camera{grid-template-rows:auto auto 1fr auto auto}
 .fks.camera .strip{display:none}
 .fks.camera .exampleLabel{grid-area:1/1/-1/2;align-self:start;margin:0}
 .fks.camera .lens,.fks .confirmPhoto,.fks .splitPages{grid-area:1/1/-1/2;align-self:stretch;margin:0;min-height:0}
 .fks.camera .lens{margin-top:22px;border-radius:10px}
 .fks.camera .sample.openGuide:not(.topGuide){width:min(89cqw,127cqh)}
 .fks.camera .sbar{grid-area:1/2}
 .fks.camera .skipBack,.fks.camera .scanMode{grid-area:2/2;justify-self:center}
 .fks.camera .notice{grid-area:3/2;justify-self:center;padding:0}
 .fks.camera .editNote{grid-area:4/2}
 .fks.camera .controls{grid-area:5/2;padding:0}
 .fks .splitPages{align-content:center;gap:6px;padding:8px}
 .fks .splitPages img{max-height:71dvh}
 .fks .splitPages.topGuide img{height:calc(50dvh - 54px)}
 .fks .splitPages+div,.fks .notice{align-self:center}
 .fks .pairSpin,.fks .deletePhoto{justify-self:center}
 .fks:has(.splitPages) h2{font-size:1.74em}
 .fks:has(.fallback) .pair button{font-size:.93em}
}

`
// Only retain open scans in this page's memory. Neither the files nor text
// are written to client storage. Each collection owns independent drafts.
const pauses=new Set()
window.showUnfinished=()=>{
 const items=[...pauses].filter(item=>item.demo===window.isDemo).reverse()
 if(!items.length)return
 const area=document.createElement('section')
 area.id='unfinished'
 area.innerHTML='<h2>Unfinished scans <span>'+items.length+'</span></h2>'+(window.DraftCloud&&!window.isDemo?'':'<p>Current session only</p>')
 document.getElementById('branding').after(area)
 const first=document.getElementById('firstScan')
 if(first)first.lastChild.textContent='Scan another card'
 items.forEach(item=>{
  const row=document.createElement('div')
  row.className='pendingRow'
  row.innerHTML='<button data-resume-scan><img alt=""><span><strong></strong><small></small><b>Resume →</b></span></button><button data-discard-scan>Discard</button>'
  const image=row.querySelector('img')
  if(item.photo)image.src=item.photo
  else image.remove()
  row.querySelector('strong').textContent=item.title
  row.querySelector('small').textContent=item.status+' · '+item.time.toLocaleTimeString([],{hour:'numeric',minute:'2-digit'})
  row.querySelector('[data-resume-scan]').onclick=()=>window.route('scan',{resume:item})
  const discard=row.querySelector('[data-discard-scan]')
  discard.setAttribute('aria-label','Discard '+item.title)
  discard.onclick=()=>{
   const dialog=document.createElement('dialog')
   dialog.className='forgetScan'
   dialog.innerHTML='<h2>Discard unfinished scan?</h2><p></p><button data-do="cancel">Keep progress</button><button data-forget>Discard progress</button>'
   dialog.querySelector('p').textContent=item.title+' · '+item.status+'. This removes unfinished photos and edits. Cards already saved stay in your collection.'
   dialog.querySelector('[data-do=cancel]').onclick=()=>dialog.close()
   dialog.querySelector('[data-forget]').onclick=()=>{
    dialog.close();pauses.delete(item);item.release();window.route('home')
   }
   dialog.onclose=()=>dialog.remove()
   area.prepend(dialog);dialog.showModal()
  }
  area.append(row)
 })
}
let dispose=()=>{}
window.stopScan=()=>dispose()
window.renderScan=(stored,editing,initialAlbum,resume,cloud,guidedBatch=false)=>{
 dispose()
 if(resume&&resume.demo===window.isDemo&&pauses.delete(resume)){resume.restore();return}
 const panel=document.querySelector('#panel'), root=document.createElement('section')
 root.className='fks';panel.onclick=null;panel.replaceChildren(root)
 const formats={folded:'Folded card',top:'Top-fold card',postcard:'Postcard',photo:'Photo card',invitation:'Invitation · Multiple pages'}
 let details={},turns=[],crops=[],adding=false,faces=[],stopCrop=null,saving=false;let nameValue=null,titleValue=null; let format='folded',batch=guidedBatch,idx=0,images=[],retaking=false,count=0,active=true,created=null
 // A saved scan borrows existing sources. Only newly selected or generated
 // URLs belong to this editor and can be released when cancelling or retaking.
 // Cards in a deferred batch own their photos independently of the active scan.
 const queue=[]
 const batchAlbums={metadata:new Map(),covers:new Map()}
 let defer=false
 const deferred=()=>batch&&defer
 const originals=new Set(editing?.card.images||[])
 // Framing illustrations are kept separate from captured files and demo cards.
 const postcardGuides=['postcard-front.jpg','postcard-back.jpg']
 const guides={front:'sophie.jpg',left:'birthday-left.jpg',right:'note-sophie.jpg',back:'birthday-back.jpg'}
 const urls=new Set()
 const releaseScan=()=>{root.querySelector('.foldFrame')?.dispose?.();active=false;queue.splice(0).forEach(({card})=>card.images.forEach(u=>URL.revokeObjectURL(u)));stopCrop?.();urls.forEach(u=>URL.revokeObjectURL(u));urls.clear()}
 const demo=window.isDemo
 const remote=demo||editing||stored?null:cloud?.doc||window.DraftCloud?.create()
 const completed=cloud?.state.completed||[]
 let ended=false
 const historyRecord=card=>{
  if(!remote)return
  card.cloudId=remote.id+"_"+completed.length
  const {id,...copy}=card
  completed.push(copy)
 }
 function albumRecords(cards){
  const node=panel.firstElementChild
  const staged=node?.stagedAlbums||batchAlbums.metadata
  const ids=new Set(cards.flatMap(c=>c?.albums||[]))
  if(initialAlbum)ids.add(initialAlbum)
  return [...ids].map(id=>({
   id,catalog:window.albumLibrary?.owns(id)===true,name:FamilyAlbums.metadata(id,staged).name,children:FamilyAlbums.names(id,staged).filter(Boolean),
   cover:node?.stagedCovers?.get(id)||batchAlbums.covers.get(id)||AlbumCovers.snapshot(id)
  }))
 }
 function publishCompleted(){
  if(!remote)return
  if(!completed.length){remote.remove();return}
  remote.snapshot({title:batch?'Saved batch':completed[0].title,status:completed.length+' saved',saved:completed.length,complete:true},
   {images:[],completed,albumRecords:albumRecords(completed)},true)
 }
 // Use the scanner model, not HTML or serialized event handlers. A photo
 // reference is converted to an opaque, draft-scoped immutable object ID.
 function checkpoint(urgent=false){
  if(!remote||!active||!hasProgress()||saving||stopCrop)return
  const node=panel.firstElementChild
  const queued=queue.map(entry=>({...entry.card,...entry.editor?.recoveryDetails?.()}))
  const step=queue.findIndex(e=>e.editor===node)
  const organizing=step<0&&!!node.recoveryDetails
  const values=organizing?node.recoveryDetails():details
  const stage=step>=0?'batchDetails':organizing?'organize':draft?'review':pending?'pending':root.querySelector('[data-do=start]')||confirmAction==='batch'?'choose':root.classList.contains('camera')?'lens':'review'
  const quick=root.querySelectorAll('.editfields input')
  const state={initialAlbum,format:draft?.format||format,batch:draft?.batch??batch,defer:draft?.defer??defer,count,images,turns,crops,faces,idx,retaking,adding,stage,step,details:values,
   nameValue:organizing?values.sender:(quick[0]?.value??nameValue),titleValue:organizing?values.title:(quick[1]?.value??titleValue),
   queue:queued,completed,paired:!!root.querySelector('[data-do=both][aria-pressed=true]'),
   pending:pending?{split:pending.split,src:pending.src,turn:pending.turn,crop:pending.crop,needsCheck:pending.needsCheck,both:!!pending.file}:null,
   albumRecords:albumRecords([...completed,...queued,values])}
  const title=batch?'Batch · '+(defer?'Details at the end':'Details as you go'):formats[state.format]
  const countText=(batch?count+(defer?' queued':' saved')+' · ':'')
  const status=step>=0?'Card '+(step+1)+' of '+queue.length:countText+(stage==='choose'?'Choose format':images.length+' of '+faces.length+' pages')
  return remote.snapshot({title,status,saved:completed.length,complete:false},state,urgent)
 }
 function changed(){setTimeout(()=>checkpoint(),0)}
 function flush(){checkpoint(true)}
 function observe(on){
  if(!remote)return
  const fn=on?'addEventListener':'removeEventListener'
  for(const name of ['input','change','click'])panel[fn](name,changed,true)
  document[fn]('visibilitychange',flush)
  window[fn]('pagehide',flush)
 }
 observe(true)
 const hasProgress=()=>!editing&&!stored&&!ended&&!!(images.length||queue.length||pending||(batch&&count))
 let exiting=false
 const pause=()=>{
  if(exiting||saving||!active||!hasProgress())return
  exiting=true
  const exit=()=>{
   window.route('home')
   exiting=false
   const toast=document.createElement('div')
   toast.id='scanToast';toast.setAttribute('role','status')
   toast.textContent=remote?'Scan progress saved':'Saved for this session'
   panel.append(toast)
   setTimeout(()=>toast.remove(),2700)
  }
  if(!remote){exit();return}
  // Keep the scanner and its form intact until this exact snapshot is durable.
  const dialog=document.createElement('dialog')
  dialog.className='forgetScan savingProgress'
  dialog.innerHTML='<h2 role="status">Saving scan progress…</h2><p></p><button data-retry>Retry</button><button data-do="cancel">Keep editing</button>'
  const retry=dialog.querySelector('[data-retry]'),title=dialog.querySelector('h2'),message=dialog.querySelector('p')
  const close=()=>{dialog.close();dialog.remove()}
  const keep=()=>{close();exiting=false}
  dialog.oncancel=e=>{e.preventDefault();keep()}
  dialog.lastElementChild.onclick=keep
  document.body.append(dialog)
  async function saveAndExit(){
   if(retry.disabled)return
   retry.disabled=true;retry.hidden=true
   title.textContent='Saving scan progress…'
   message.textContent='Waiting for cloud storage to confirm.'
   try{
    const token=checkpoint()
    await remote.confirm(token)
   }catch{
    if(!dialog.isConnected)return
    retry.disabled=false;retry.hidden=false
    title.textContent='Progress not confirmed'
    message.textContent='Your scans are still here. Check your connection and try again.'
    retry.focus()
    return
   }
   if(!dialog.isConnected||!active)return
   close();exit()
  }
  retry.onclick=saveAndExit
  dialog.showModal()
  saveAndExit()
 }
 // The detached screen retains exact in-progress field values, selections,
 // transformations and callbacks, including a partially edited batch page.
 const suspend=()=>{
  dispose=()=>{}
  observe(false);checkpoint(true)
  if(!hasProgress()||saving||stopCrop){if(!ended&&!hasProgress()&&remote&&(remote.version||remote.next))remote.remove();releaseScan();return}
  const node=panel.firstElementChild,scroll=panel.scrollTop
  const events={onclick:panel.onclick,oninput:panel.oninput,onchange:panel.onchange}
  const batchStep=node.querySelector('.batchSummary')?node.querySelector('.bar h2').textContent:''
  const pages=images.filter(Boolean).length
  const title=batch?'Batch · '+(defer?'Details at the end':'Details as you go'):formats[format]
  const progress=pages+' of '+faces.length+' pages'
  const suffix=node.querySelector('.editor')?'Details · '+pages+' pages':node.querySelector('.review')?'Review · '+pages+' pages':pending?'Check photo':pages?progress:'Choose format'
  const status=batchStep||(batch?count+(defer?' queued':' saved')+' · ':'')+suffix
  // A file picker may still be decoding. Resume on its guide rather than
  // leave a disabled scanner waiting on a stale asynchronous callback.
  const interrupted=node.querySelector('.pairWorking,[data-source]')&&!!node.querySelector('button:disabled,.pairWorking')
  const paired=!!pending?.file||!!node.querySelector('[data-do=both][aria-pressed=true]')
  active=false
  pauses.add({demo,time:new Date(),title,status,photo:display(0)||queue[0]?.card.images[0]||pending?.src,
   release(){publishCompleted();releaseScan()},restore(){
    observe(true)
    active=true;dispose=suspend
    panel.replaceChildren(node);Object.assign(panel,events)
    if(interrupted){releasePair();lens(paired)}
    else{node.refreshAlbums?.();panel.scrollTop=scroll}
   }})
 }
 dispose=suspend
 const attachPause=()=>{
  const header=panel.querySelector('.editor .bar')
  const control=document.createElement('button')
  control.type='button';control.textContent='Save & exit';control.className='pauseEditor'
  control.onclick=pause
  header.querySelector('img').replaceWith(control)
  header.classList.add('canPause')
  if(remote)header.after(DraftCloud.badge())
 }
 const baseFaces=()=>['Front',...(format==='folded'?['Inside left','Inside right']:format==='top'?['Inside top','Inside bottom']:[]),'Back']
 const hasBack=()=>faces.at(-1)==='Back'
 // The back is optional. Only real interior pages may be rearranged.
 const insideEnd=()=>faces.length-Number(hasBack())
 const atBack=()=>!adding&&hasBack()&&idx===faces.length-1
 const canSkip=()=>atBack()&&!retaking&&!images[idx]&&images.length===idx
 const names=()=>{let num=0;return faces.map(f=>f==='Insert'?'Insert '+(++num):f)}
 const pageSide=n=>({'Inside left':'left','Inside right':'right','Inside top':'top','Inside bottom':'bottom'})[faces[n]]
 const currentSide=()=>adding?undefined:pageSide(idx)
 const display=n=>crops[n]?.url||images[n]
 const angle=n=>(turns[n]-(crops[n]?.turn||0)+4)%4
 const release=url=>{if(urls.delete(url))URL.revokeObjectURL(url)}
 const discardCrop=n=>{release(crops[n]?.url);crops[n]=null}
 const editCrop=n=>{
  const scroll=panel.scrollTop
  stopCrop=window.openCrop({panel,name:names()[n],hint:pageSide(n),src:images[n],turn:turns[n],previous:crops[n],finish:result=>{
   stopCrop=null
   if(result!==undefined){
    discardCrop(n)
    if(result){
     const {points,turn,blob}=result,url=URL.createObjectURL(blob)
     urls.add(url);crops[n]={points,turn,url}
    }
   }
   review();panel.scrollTop=scroll
  }})
 }
 const btn=(action,body,cls='',attrs='')=>'<button type="button" class="'+cls+'" data-do="'+action+'" '+attrs+'>'+body+'</button>'
 const bar=()=>'<div class="sbar">'+btn('return',svg('back'),'','aria-label="Back"')+'<img src="'+'mark.jpg'+'" alt=""><span>Fold <i>&amp;</i> Keep</span></div>'
 const heading=(title,body)=>'<div><h2>'+title+'</h2><p class="sub">'+body+'</p></div>'
 const screen=(html,camera=false)=>{root.querySelector('.foldFrame')?.dispose?.();root.onpointerdown=root.onfocusin=null;root.className='fks'+(camera?' camera':'');root.innerHTML='<style>'+css+'</style>'+html;panel.scrollTop=0;root.scrollIntoView({block:'start'})
  if(remote){
   const info=root.querySelector('.notice small')
   if(info)info.replaceWith(DraftCloud.badge())
   else if(root.querySelector('.review,[data-do=start]'))root.querySelector('.sbar').after(DraftCloud.badge())
   changed()
  }
 }
 // Changing a format selection must not mutate the review in progress.
 // Hold the original settings until the user resumes or explicitly discards.
 let draft=null,confirmAction=null
 // Keep the entry point independent of any album changes in the draft.
 const leaveScanner=()=>{if(remote&&(count||images.length||remote.version))publishCompleted();ended=true;initialAlbum?window.route('albums',initialAlbum):window.route('home')}
 const initialDetails=()=>initialAlbum?{album:initialAlbum,albums:[initialAlbum]}:{}
 const resetScan=()=>{
  details=initialDetails();nameValue=null;titleValue=null;turns=[];crops=[];adding=false;faces=baseFaces();images=[];urls.forEach(u=>URL.revokeObjectURL(u));urls.clear();idx=0;retaking=false
 }
 const choose=()=>{
  if(!draft)resetScan()
  panel.onclick=null;panel.replaceChildren(root)
  const resume=draft?btn('resume','Resume review <small>· '+images.length+(images.length===1?' photo':' photos')+'</small>','btt resume'):''
  const status=count&&!draft?'<p role="status" class="batchStatus">'+count+(count===1?' card':' cards')+(deferred()?' queued · Details at the end':' saved · Same format or another?')+'</p>':''
  const option=batch?btn('defer','<span>Add details at the end<small>Review photos now. Organize later.</small></span><span class="sw"></span>','batch defer','role="switch" aria-checked="'+defer+'"'):''
  const controls=count
   ?'<div class="pair batchActions">'+btn('finishBatch','Finish batch','btt')+btn('start',draft?'Start a new scan':'Scan next card','btt primary')+'</div>'
   :btn('batch','<span>Batch mode<small>Scan multiple cards in a row</small></span><span class="sw"></span>','batch','role="switch" aria-checked="'+batch+'"')+option+btn('start',draft?'Start a new scan':'Start scan','btt primary')
  screen(bar()+(count?'<h2>Choose a format</h2>'+status:heading('Choose a format',remote?'Scans auto-save to your private cloud storage.':'What are you scanning?'))+resume+'<div class="sg">'+Object.entries(formats).map(([key,title])=>btn(key,'<div class="illus '+key+'"><span><img src="'+(key==='postcard'?postcardGuides[0]:guides.front)+'" alt=""></span></div>'+(key==='invitation'?'<span>'+title+'<small>Front, optional back & inserts</small></span>':title)+(format===key?'<span class="ok">'+svg('yes')+'</span>':''),key==='invitation'?'tile wideChoice':'tile','aria-pressed="'+(key===format)+'"')).join('')+'</div>'+controls)
  if(count||draft)root.querySelector('.sbar').insertAdjacentHTML('beforeend',btn('pause','Save & exit','pauseScan'))
 }
 const askToDiscard=action=>{
  confirmAction=action
  const exit=action==='close'
  screen('<div class="discard" role="alertdialog" aria-labelledby="discardTitle" aria-describedby="discardText"><h2 id="discardTitle">Discard this scan?</h2><p id="discardText">'+(exit?'Leaving the scanner':action==='finish'?'Finishing without this scan':'Starting a new scan')+' will remove all '+images.length+' photos and any unsaved edits from this card.</p>'+btn('cancel','Keep scan','btt primary')+btn('discard',exit?'Discard this scan':action==='finish'?'Discard scan and finish':'Discard and start over','btt')+'</div>')
  root.querySelector('[data-do=cancel]').focus({preventScroll:true})
 }
 let pending=null,previewIndex=-1,reviewScroll=0,undoDelete=false
 const askToDelete=()=>{
  const page=names()[previewIndex]
  screen('<div class="discard" role="alertdialog" aria-labelledby="deleteTitle" aria-describedby="deleteText"><h2 id="deleteTitle">Delete this photo?</h2><p id="deleteText">Only the '+page+' photo and its edits will be removed. You’ll see the framing guide for this page again. You can undo until you replace it.</p>'+btn('cancel','Keep photo','btt primary')+btn('deleteConfirmed','Delete photo','btt deletePhoto')+'</div>')
  root.querySelector('[data-do=cancel]').focus({preventScroll:true})
 }
 const inspectPhoto=n=>{
  if(previewIndex===-1)reviewScroll=panel.scrollTop
  previewIndex=n
  const label=names()[n],rotation=angle(n)
  screen('<div class="previewHead">'+btn('cancel',svg('back'),'','aria-label="Close preview"')+'<div class="faceTitle">'+label+'</div><small>'+(n+1)+' of '+faces.length+'</small></div>'+
   '<button class="confirmPhoto photoZoom" aria-label="Zoom '+label+'" aria-pressed="false"><img src="'+display(n)+'" class="'+(rotation%2?'side':'')+'" style="--angle:'+rotation*90+'deg" alt="'+label+'"></button>'+
   '<div class="zoomBar">'+btn('less','−','','aria-label="Zoom out"')+'<span aria-live="polite">Tap photo to zoom</span>'+btn('more','+','','aria-label="Zoom in"')+'</div>'+
   '<div class="pair">'+btn('replace',svg('camera')+'Retake','btt')+btn('closePreview','Back to review','btt primary')+'</div>'+btn('deletePhoto',svg('trash')+'Delete photo','deletePhoto'))
  const viewport=root.querySelector('.photoZoom'),img=viewport.firstChild
  let scale=1,tx=0,ty=0,pan=null
  function redraw(){
   const w=viewport.clientWidth,h=viewport.clientHeight
   const iw=(rotation%2?img.naturalHeight:img.naturalWidth)||w,ih=(rotation%2?img.naturalWidth:img.naturalHeight)||h
   const factor=Math.min(w/iw,h/ih)*scale
   const clampPan=(v,max)=>Math.max(-max,Math.min(v,max))
   tx=clampPan(tx,Math.max(0,(iw*factor-w)/2));ty=clampPan(ty,Math.max(0,(ih*factor-h)/2))
   img.style.transform='translate('+tx+'px,'+ty+'px) scale('+scale+') rotate(var(--angle))'
   viewport.setAttribute('aria-pressed',scale>1)
   root.querySelector('.zoomBar span').textContent=scale>1?Math.round(scale*100)+'% · Drag to pan':'Tap photo to zoom'
   root.querySelector('[data-do=less]').disabled=scale===1
   root.querySelector('[data-do=more]').disabled=scale===5
  }
  function zoomTo(z,x=0,y=0){
   const f=z/scale;tx=tx*f+x*(1-f);ty=ty*f+y*(1-f);scale=z;redraw()
  }
  root.querySelector('[data-do=less]').onclick=()=>zoomTo(Math.max(1,scale-1))
  root.querySelector('[data-do=more]').onclick=()=>zoomTo(Math.min(5,scale+1))
  viewport.onpointerdown=e=>{
   if(pan||e.button!==0)return
   viewport.setPointerCapture(e.pointerId)
   pan={x:e.clientX,y:e.clientY,id:e.pointerId,tx,ty,moved:false}
  }
  viewport.onpointermove=e=>{
   if(pan?.id!==e.pointerId)return
   const dx=e.clientX-pan.x,dy=e.clientY-pan.y
   if(Math.hypot(dx,dy)>6)pan.moved=true
   if(pan.moved&&scale>1){tx=pan.tx+dx;ty=pan.ty+dy;redraw()}
  }
  viewport.onpointerup=e=>{
   if(pan?.id!==e.pointerId)return
   if(!pan.moved){
    const rect=viewport.getBoundingClientRect()
    zoomTo(scale>1?1:2,e.clientX-rect.left-rect.width/2,e.clientY-rect.top-rect.height/2)
   }
   pan=null
  }
  viewport.onpointercancel=()=>pan=null
  viewport.onclick=e=>{if(!e.detail)zoomTo(scale>1?1:2)}
  viewport.onkeydown=e=>{
   const vector={ArrowLeft:[1,0],ArrowRight:[-1,0],ArrowUp:[0,1],ArrowDown:[0,-1]}[e.key]
   if(!vector)return
   e.preventDefault();tx+=vector[0]*32;ty+=vector[1]*32;redraw()
  }
  redraw();viewport.focus({preventScroll:true})
 }
 const closePreview=()=>{
  const n=previewIndex;previewIndex=-1
  review();panel.scrollTop=reviewScroll
  root.querySelector('[data-do=edit'+n+']').focus({preventScroll:true})
 }
 const previewPhoto=()=>{
  panel.replaceChildren(root)
  const {src,turn,crop}=pending,rotation=(turn-(crop?.turn||0)+4)%4
  const label=adding?'New insert':names()[idx],side=currentSide()
  let notice='You can adjust this again before saving.'
  if(crop?.automatic)notice='Crease found. Check the '+side+' page or tap Crop to adjust.'
  else if(pending.needsCheck)notice='Check that only the '+side+' page is selected in Crop.'
  else if(side)notice='Check the '+side+' page before continuing.'
  screen('<div class="previewHead">'+btn('backToCamera',svg('back'),'captureBack','aria-label="Back to retake photo" title="Retake photo"')+
   '<div class="faceTitle">'+label+'</div></div><div class="confirmPhoto"><img alt="Check '+label+'" src="'+(crop?.url||src)+'" class="'+(rotation%2?'side':'')+'" style="--angle:'+rotation*90+'deg"></div><div class="pair">'+btn('spin',svg('rotate')+'Rotate 90°','btt')+btn('trim',svg('crop')+'Crop','btt')+'</div><p class="notice">'+notice+'</p><div class="pair">'+btn('cancel','Retake','btt')+btn(pending.needsCheck?'trimCheck':'use',pending.needsCheck?'Check page':'Use photo','btt primary')+'</div>')
 }
 const guideImage=()=>{
  if(format==='postcard'&&!adding&&faces[idx]!=='Insert')return postcardGuides[idx===0?0:1]
  if(adding||faces[idx]==='Insert')return guides.right
  if(currentSide())return ['top','left'].includes(currentSide())?guides.left:guides.right
  return idx===0?guides.front:guides.back
 }
 const offerPair=()=>idx===1&&!adding&&!retaking&&insideEnd()===3&&!images[1]&&!images[2]&&['folded','top'].includes(format)
 const splitPreview=pages=>{
  const labels=format==='top'?['Top','Bottom']:['Left','Right']
  screen(heading('Check both pages','How does the split look?')+
   '<div class="splitPages '+(format==='top'?'topGuide':'')+'">'+pages.map((page,i)=>'<div><img src="'+page.crop.url+'" alt="'+labels[i]+' page"><small>'+labels[i]+' page</small></div>').join('')+'</div>'+
   '<div>'+(!demo&&window.DraftCloud?.benchEnabled?.()?'Full test photo kept for 30 days · Manage in Settings.':
    !demo&&window.DraftCloud?.benchPending?.()?'If enabled, a test copy is kept 30 days · Settings.':'You can crop and rotate each page in Review scans.')+'</div>'+
   btn('cancel',svg('pencil')+'Adjust fold','pairSpin')+
   '<div class="pair splitActions">'+btn('retakePair','Retake','btt')+btn('usePair','Use both pages','btt primary')+'</div>')
 }
 const releasePair=(keepSource=false)=>{
  if(!pending?.file)return
  for(const page of pending.pages||[])release(page.crop.url)
  pending.pages=null
  if(!keepSource){release(pending.src);pending=null}
 }
 function showFold(draft,photo,message){
  const top=format==='top',state=draft.split
  const labels=['Top left corner','Top right corner','Bottom right corner','Bottom left corner',
   ...(top?['Left fold endpoint','Right fold endpoint']:['Top fold endpoint','Bottom fold endpoint']),'Move entire fold']
  const controls=labels.map((label,i)=>'<button aria-label="'+label+'" class="'+(i===6?'crease slider'+(top?' vertical':''):i>=4?'crease':'')+'">'+(i===6?'<svg viewBox="0 0 24 24"><path d="M2 12h20m-6-6 6 6-6 6M8 6l-6 6 6 6"/></svg>':'')+'</button>').join('')
  const status=message||(state.auto?'Check the fold':'Set the fold')
  screen('<div class="foldBar">'+btn('cancel','Retake')+btn('one','Scan separately')+btn('pause','Save & exit')+'</div>'+
   '<div class="foldIntro"><h2 role="status">'+status+'</h2><p>Drag the gold line to the crease. Adjust its ends and the four white corners.</p></div>'+
   '<div class="foldDesk"><div class="foldFrame" role="group" aria-label="Adjust the fold and card corners">'+
   '<svg viewBox="0 0 1000 1000" preserveAspectRatio="none" aria-hidden="true"><path fill-rule="evenodd"/><path/><path/><path/></svg>'+controls+'</div></div>'+
   '<div class="foldTools">'+btn('spinPair',svg('rotate')+'Rotate 90°')+btn('retryPair','Try again')+btn('resetPair','Reset')+'</div>'+
   btn('splitPair','Split pages','btt primary'))
  FoldEditor.mount(root.querySelector('.foldFrame'),photo,draft.turn,top,state,changed)
 }
 async function splitInside(draft,action='detect'){
  const {src,turn}=draft,top=format==='top'
  const working=action==='apply'?'Splitting pages…':action==='detect'?'Finding the fold…':'Opening photo…'
  screen('<div class="pairWorking"><h2 role="status">'+working+'</h2>'+btn('cancel','Cancel','btt')+'</div>')
  const alive=()=>active&&pending===draft&&draft.turn===turn
  const photo=new Image();photo.src=src
  try{await photo.decode()}catch{
   if(alive())screen(heading('Can’t open this photo','Try taking the photo again.')+btn('cancel','Retake','btt'))
   return
  }
  if(!alive())return
  if(action==='detect'||!draft.split){
   const hints={}
   let auto=null
   if(action==='detect')try{auto=await FoldEditor.suggest(photo,turn,top,hints)}catch{}
   if(!alive())return
   if(auto&&!FoldEditor.usable(auto.pages,top))auto=null
   const outline=!auto&&FoldEditor.usable(hints.outline,top)?hints.outline:null
   const pages=auto?.pages||outline||FoldEditor.suggested(top)
   draft.split={auto,outline,pages}
  }
  const state=draft.split
  if(!FoldEditor.usable(state.pages,top))state.pages=FoldEditor.suggested(top)
  if(action!=='apply'){showFold(draft,photo);return}
  let result
  try{result=await FoldEditor.correct(photo,turn,state.pages)}catch{}
  if(!alive())return
  if(!result){showFold(draft,photo,'Couldn’t split. Try again.');return}
  draft.pages=result.map(({blob,points})=>{
   const cropped=URL.createObjectURL(blob);urls.add(cropped)
   return {turn,crop:{url:cropped,points,turn,automatic:!!state.auto&&JSON.stringify(state.pages)===JSON.stringify(state.auto.pages)}}
  })
  splitPreview(draft.pages)
 }
 const lens=(both=false)=>{
  if(both)window.loadOpenCV?.().catch(()=>{})
  const faces=names(),sample=guideImage(),side=currentSide()
  const crease={left:'right',right:'left',top:'bottom',bottom:'top'}[side]
  const mode=offerPair()?'<div class="scanMode" role="group" aria-label="Inside capture mode">'+btn('one','One page','','aria-pressed="'+!both+'"')+btn('both','Both pages','','aria-pressed="'+both+'"')+'</div>':''
  const direction=format==='top'?'Hold your phone upright (portrait).':'Turn your phone sideways (landscape).'
  const guide=both?'<strong>'+direction+'</strong>Keep all four corners and the crease in frame.':side?'Photograph the '+side+' page. Include the crease on the '+crease+'.':'Place your card on a plain, dark background to help us find the corners.'
  const face=both?'Inside':adding?'Insert':faces[idx]
  const example=both?'<div class="sample openGuide '+(format==='top'?'topGuide':'')+'">'+[guides.left,guides.right].map((pic,n)=>'<span><img src="'+pic+'" alt="'+faces[n+1]+'" draggable="false"></span>').join('')+'</div>':'<div class="sample'+(postcardGuides.includes(sample)?' postcardGuide':'')+'"><img src="'+sample+'" alt="How to frame '+face+'" draggable="false"></div>'
  screen('<div class="sbar">'+(undoDelete?btn('cancel','Undo delete','undoDelete'):btn('cancel',svg('close'),'','aria-label="Close scanner"'))+
   (undoDelete?'Replace photo':adding?'Add a page':atBack()&&!images[idx]?'Optional back':retaking?'Retake photo':'Scan a card')+
   '<small>'+(adding?'One photo per side'+(hasBack()?' · Before back':''):(atBack()&&!images[idx]?'':face+' · ')+(both?'2–3':idx+1)+' of '+faces.length)+(batch?' · Card '+(count+1):'')+'</small></div>'+
   '<div class="strip">'+faces.map((_,n)=>'<i class="'+(n<=idx+(both?1:0)?'on':'')+'"></i>').join('')+'</div>'+
   (canSkip()?btn('skipBack','Skip back','skipBack'):mode)+'<span class="exampleLabel">Framing example</span><div class="lens">'+example+'</div>'+
   '<div class="notice" role="status">'+guide+'<small>Progress saves automatically this session only.</small></div>'+
   '<p class="editNote">You can crop and rotate after taking the photo.</p>'+
   '<div class="controls">'+btn('camera',svg('camera')+'Take photo')+btn('file',svg('gallery')+'Gallery')+'</div>'+
   '<input hidden data-source="camera" type="file" accept="image/*" capture="environment"><input hidden data-source="file" type="file" accept="image/*">',true)
  if(hasProgress()&&!adding&&!retaking)root.querySelector('.sbar').insertAdjacentHTML('beforeend',btn('pause','Save & exit','pauseScan'))
  // Native WebView routes the capture input to ACTION_IMAGE_CAPTURE. A browser
  // without capture support can still select a file via its native picker.
  let reading=false
  for(const input of root.querySelectorAll('input[type=file]'))input.onchange=async()=>{
   if(!input.files.length||reading||!active||!input.isConnected)return
   reading=true
   const url=URL.createObjectURL(input.files[0]);urls.add(url)
   const photo=new Image();photo.src=url
   const ready=()=>active&&input.isConnected
   root.querySelectorAll('button:not([data-do=cancel])').forEach(button=>button.disabled=true)
   root.querySelector('.notice').textContent=side?'Looking for the fold…':'Opening photo…'
   try{await photo.decode()}
   catch{
    release(url)
    if(ready()){
     root.querySelector('.notice').textContent='Unable to open that photo. Try a JPEG or PNG.'
     root.querySelectorAll('button').forEach(button=>button.disabled=false)
     input.value='';reading=false
    }
    return
   }
   if(!ready()){release(url);return}
   const autoPortrait=format!=='postcard'&&photo.naturalWidth>photo.naturalHeight&&side!=='left'&&side!=='right'
   if(both){
    // Full spreads retain their EXIF orientation until the user turns them.
    pending={src:url,file:input.files[0],turn:0}
    splitInside(pending)
    return
   }
   const turn=autoPortrait?1:0
   let result=null,crop=null
   if(side){
    try{result=await window.detectInsidePage(photo,turn,side)}catch{}
    if(!ready()){release(url);return}
    if(result){
     const cropped=URL.createObjectURL(result.blob);urls.add(cropped)
     crop={url:cropped,points:result.points,turn,automatic:true}
    }
   }
   pending={src:url,turn,crop,needsCheck:!!side&&!crop}
   previewPhoto()
  }
 }
 // EXIF-aware auto-portrait deliberately leaves horizontal inside spreads wide.
 const acceptPhoto=()=>{
  // The guide never enters pending. Only a decoded file from the active picker does.
  if(!pending||pending.needsCheck||!urls.has(pending.src))return
  const {src,turn,crop}=pending
  pending=null
  if(adding){
   faces.splice(idx,0,'Insert')
   for(const a of [images,turns,crops])a.splice(idx,0,null)
   adding=false;retaking=true
  }
  undoDelete=false
  discardCrop(idx)
  crops[idx]=crop
  turns[idx]=turn
  if(urls.delete(images[idx]))URL.revokeObjectURL(images[idx])
  images[idx]=src
  if(retaking||idx===names().length-1)review()
  else{idx++;lens()}
 }
 const orient=n=>{
  const img=root.querySelector('[data-do="edit'+n+'"] img')
  img.classList.toggle('side',!!(angle(n)%2))
  img.style.setProperty('--angle',90*angle(n)+'deg')
 }
 const extended=()=>faces.includes('Insert')
 const tools=(name,n)=>{
  const rotate=btn('rotate'+n,svg('rotate')+'90°','rotate','aria-label="Rotate '+name+' 90 degrees clockwise"')
  const crop=btn('crop'+n,svg('crop')+'Crop','rotate'+(crops[n]?' applied':''),'aria-label="Crop & straighten '+name+'"')
  const move=(action,label,text,disabled)=>btn(action+n,text,'','aria-label="'+label+' '+name+'" '+(disabled?'disabled':''))
  const interior=!editing&&extended()&&n>0&&n<insideEnd()
  const arrange=interior?'<div class="move">'+move('earlier','Move earlier','←',n===1)+(faces[n]==='Insert'?move('remove','Remove','×'):'' )+move('later','Move later','→',n===insideEnd()-1)+'</div>':''
  return '<div class="pair tools">'+crop+rotate+'</div>'+arrange+(editing?btn('replaceFace'+n,svg('camera')+'Retake','retakeFace','aria-label="Retake '+name+'"'):'')
 }
 const review=()=>{
  retaking=false
  panel.onclick=null;panel.replaceChildren(root)
  const intro=editing?heading('Edit scans','Retake any page or tap a photo to preview it.'):heading('Review scans','Tap a photo to preview or retake.')
  const option=!hasBack()?btn('addBack','+ Add back','btt'):''
  const pages=editing?'':btn('addPage','+ Add page','btt')
  const add=option||pages?'<div class="pair insertTools">'+pages+option+(!option?'<span>'+faces.length+' photos · '+(extended()?'Arrows move pages. × removes an insert.':'Add inserts before the back.')+'</span>':'')+'</div>':''

  const grid='<div class="sg">'+names().map((name,n)=>'<div class="review">'+btn('edit'+n,'<div class="portrait"><img alt="" src="'+display(n)+'"></div><span>'+name+svg('zoom')+'</span>','retake','aria-label="Preview '+name+'"')+tools(name,n)+'</div>').join('')+'</div>'
  const actions=deferred()?'<small>Card '+(count+1)+' · Add details when you finish the batch.</small>'+btn('save','Add to batch','btt primary'):editing?
   '<small role="status">Your original photos stay unchanged until you save.</small><div class="pair savedActions">'+btn('leaveScans','Cancel','btt')+btn('save','Save changes','btt primary')+'</div>':
   '<div class="editfields">'+(details.sent?'<label>To<input maxlength="100" placeholder="Recipient"></label>':'<div><label id="quickSenderLabel" for="quickSender">'+(details.senders?.length>1?'First sender':'From')+'</label><div class="quickName named"></div></div>')+'<label>Title<input maxlength="60" placeholder="Card title"></label></div>'+btn('organize',svg('pencil')+'Organize · '+(details.senders?.length>1?details.senders.length+' senders':'Add senders & albums'),'btt')+'<small>'+(remote?'':'Photos disappear on refresh.')+'</small><div class="pair">'+btn('retake','Retake all','btt')+btn('save','Save card','btt primary')+'</div>'
  screen(bar()+intro+add+grid+actions)
  if(!editing)root.querySelector('.sbar').insertAdjacentHTML('beforeend',btn('pause','Save & exit','pauseScan'))
  images.forEach((_,n)=>orient(n))
  if(editing||deferred())return
  if(!details.sent)window.mountQuickSender(root,details.senders?.slice(1)||[])
  const [from,title]=root.querySelectorAll('input')
  from.value=nameValue??''
  title.value=titleValue??formats[format]
  from.addEventListener('input',()=>nameValue=from.value)
  title.oninput=()=>titleValue=title.value
 }
 // One lossless rotation at save, never one re-encode per click. Process
 // sequentially and release canvas buffers before moving on to the next face.
 const rotated=async(src,turn)=>{
  if(!turn)return src
  const photo=new Image();photo.src=src;await photo.decode()
  const w=photo.naturalWidth,h=photo.naturalHeight
  const canvas=document.createElement('canvas')
  canvas.width=turn%2?h:w;canvas.height=turn%2?w:h
  try{
   const ctx=canvas.getContext('2d')
   ctx.translate(canvas.width/2,canvas.height/2)
   ctx.rotate(turn*Math.PI/2)
   ctx.drawImage(photo,-w/2,-h/2)
   const result=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'))
   if(!result)throw new Error('Photo too large')
   return URL.createObjectURL(result)
  }finally{canvas.width=canvas.height=0}
 }
 const contacts=primary=>window.cardContacts(!!details.sent,primary,details.otherPerson,details.senders?.slice(1))
 const save=async()=>{
  if(saving)return
  const known=url=>urls.has(url)||originals.has(url)
  if(images.length!==faces.length||faces.some((_,i)=>!known(images[i])||!known(display(i)))){
   root.querySelector('small').textContent='Take or choose a photo for every page before saving.'
   return
  }
  // Only after a real photo has passed review. Dismissing keeps every edit.
  if(!editing&&!demo&&window.previewPreferences.gate(()=>{if(active)save()}))return
  saving=true
  const saveButton=root.querySelector('[data-do=save]')
  saveButton.textContent='Saving…'
  root.querySelectorAll('button,input').forEach(el=>el.disabled=true)
  const saved=[]
  let savingBack=false
  try{
   for(let i=0;i<images.length;i++){
    saved.push(await rotated(display(i),angle(i)))
    if(!active)throw new Error('Cancelled')
   }
   if(editing&&hasBack()&&editing.card.images.at(-1)!==saved.at(-1)&&window.DraftCloud&&!demo){
    savingBack=true
    await DraftCloud.saveBack(editing.card,saved.at(-1))
   }
  }catch{
   saved.forEach((u,i)=>{if(u!==display(i))URL.revokeObjectURL(u)})
   saving=false
   if(active){
    root.querySelectorAll('button,input').forEach(el=>el.disabled=false)
    root.querySelector('small').textContent=savingBack?'Could not confirm the back was saved. Check your connection and try again.':'Could not rotate that photo. Try a smaller image.'
    saveButton.textContent=editing?'Save changes':deferred()?'Add to batch':'Save card'
   }
   return
  }
  saving=false
  if(editing){
   // Commit only photos after all rotations succeed. Never run addCard,
   // metadata updates or list registration when replacing an existing scan.
   editing.card.images=saved
   editing.card.faceNames=names()
   editing.card.extended=extended()
   urls.forEach(u=>{if(!saved.includes(u))release(u)})
   urls.clear()
   for(const u of originals){
    if(u.startsWith('blob:')&&!window.cards.some(c=>c.images.includes(u)))URL.revokeObjectURL(u)
   }
   editing.leave()
   return
  }

  urls.forEach(u=>{if(!saved.includes(u))release(u)})
  images=saved
  const card={date:'',...details,format,faceNames:names(),extended:extended(),images:[...images]}
  if(deferred()){
   queue.push({card:{...card,title:formats[format]}})
   urls.clear();count++;choose();return
  }
  const [from,label]=root.querySelectorAll('input'),sender=from.value.trim(),title=label.value.trim()||formats[format]
  created=window.addCard({...card,...contacts(sender),title})
  window.applySending(created);historyRecord(created)
  urls.clear();count++
  if(batch){choose();return}
  publishCompleted();ended=true;window.route('saved',created)
 }
 // Keep partially entered fields (even invalid dates and pending selectors)
 // when moving back through the wizard or returning to scan more cards.
 const detailsAt=index=>{
  const entry=queue[index]
  if(!entry.editor){
   window.organizeCard(entry.card,{pending:true,batchAlbums,
    earlierCards:()=>queue.slice(0,index).map(previous=>previous.editor?.recoveryDetails?.()||previous.card),
    back:()=>index?detailsAt(index-1):choose(),
    save:updated=>{
     Object.assign(entry.card,updated)
     if(index+1<queue.length){detailsAt(index+1);return}
     batchAlbums.commit?.()
     for(const {card} of queue.splice(0)){const item=window.addCard(card);window.applySending(item);historyRecord(item)}
     leaveScanner()
    }})
   entry.editor=panel.firstElementChild
   entry.click=panel.onclick
   const bar=entry.editor.querySelector('.bar')
   bar.querySelector('button').setAttribute('aria-label','Back')
   attachPause()
   const photos=document.createElement('div')
   photos.className='batchSummary'
   entry.card.images.forEach((url,i)=>{
    const label=entry.card.faceNames[i]
    const button=document.createElement('button')
    button.type='button';button.setAttribute('aria-label','Enlarge '+label)
    const image=new Image()
    image.alt='';image.src=url;button.append(image,label);photos.append(button)
    button.onclick=()=>{
     const modal=document.createElement('dialog')
     modal.className='batchPhoto'
     modal.setAttribute('aria-label',label)
     modal.innerHTML='<div><button type="button" aria-label="Toggle zoom"><img alt=""></button></div>'+btn('cancel','Close preview','primary')
     const zoom=modal.querySelector('div button'),large=zoom.querySelector('img')
     large.src=url;large.alt=label
     zoom.onclick=()=>zoom.classList.toggle('zoomed')
     modal.lastElementChild.onclick=()=>modal.close()
     modal.onclose=()=>{modal.remove();button.focus({preventScroll:true})}
     entry.editor.prepend(modal)
     modal.showModal()
    }
   })
   const hint=document.createElement('small')
   hint.textContent='Tap a page to enlarge · Details optional'
   bar.after(photos,hint)
  }else{
   panel.replaceChildren(entry.editor)
   panel.onclick=entry.click
   entry.editor.refreshAlbums()
  }
  panel.scrollTop=0
  entry.editor.querySelector('.bar h2').textContent='Card '+(index+1)+' of '+queue.length
  entry.editor.querySelector('.savebar button').textContent=index+1<queue.length?'Next card':'Save batch'
 }
 const guardBatch=()=>{
  confirmAction='batch'
  screen('<div class="discard" role="alertdialog" aria-labelledby="discardTitle"><h2 id="discardTitle">Discard this batch?</h2><p>You have '+count+' queued card'+(count===1?'':'s')+'. Leaving now removes the unsaved photos and details.</p>'+btn('cancel','Keep batch','btt primary')+btn('finishBatch','Finish batch','btt')+btn('discard','Discard batch','btt')+'</div>')
  root.querySelector('[data-do=cancel]').focus({preventScroll:true})
 }
 const showSaved=()=>{
  created=stored
  screen('<div class="success">'+svg('yes')+heading(window.DraftCloud&&!demo?'Added to collection':'Saved for this session',created.images.length+(created.images.length===1?' photo':' photos')+(window.DraftCloud&&!demo?'':' · No cloud upload'))+
   btn('view','<img src="'+created.images[0]+'" alt="Open saved card">')+
   '<div><div class="who"><span id="savedfrom"></span></div><div class="sub"><span id="savedtitle"></span></div></div><small>Your collection clears on refresh.</small></div>'+
   '<div class="pair postSave">'+btn('details',svg('pencil')+'Edit details','btt')+btn('rescan',svg('camera')+'Edit scans','btt')+'</div>'+btn('another',svg('scan')+'Scan another','btt')+btn('done','Done','btt primary'))
  if(window.DraftCloud&&!demo)root.querySelector('.success small').replaceWith(DraftCloud.badge())
  root.querySelector('#savedfrom').textContent=window.cardByline(created)
  root.querySelector('#savedtitle').textContent=created.title
 }
 root.onkeydown=e=>{if(e.key==='Escape'&&(previewIndex!==-1||confirmAction||undoDelete))root.querySelector('[data-do=cancel]')?.click()}
 root.onclick=e=>{e.stopPropagation();
  const button=e.target.closest('button[data-do]');if(!button)return
  const a=button.dataset.do
  if(a in formats){format=a;choose();root.querySelector('[data-do="'+a+'"]').focus({preventScroll:true});return}
  if(a.startsWith('crop')){editCrop(Number(a.slice(4)));return}
  if(a==='skipBack'&&canSkip()){faces.pop();idx=faces.length-1;review();return}
  if(a==='addBack'&&!hasBack()){idx=faces.length;faces.push('Back');retaking=true;lens();return}
  if(a==='addPage'){idx=insideEnd();adding=true;lens();return}
  const move=a.match(/^(earlier|later|remove)([0-9]+)$/)
  if(move){
   const scroll=panel.scrollTop,n=Number(move[2]),remove=move[1]==='remove'
   if(remove){discardCrop(n);release(images[n])}
   for(const arr of [faces,images,turns,crops]){
    const [item]=arr.splice(n,1)
    if(!remove)arr.splice(n+(move[1]==='earlier'?-1:1),0,item)
   }
   review();panel.scrollTop=scroll;return
  }
  if(a.startsWith('rotate')){const n=Number(a.slice(6));turns[n]=(turns[n]+1)%4;orient(n);return}
  if(a.startsWith('replaceFace')){idx=Number(a.slice('replaceFace'.length));retaking=true;lens();return}
  if(a.startsWith('edit')){inspectPhoto(Number(a.slice(4)));return}
  switch(a){
   case 'pause':pause();break
   case 'rescan':window.editSavedScans(created);break
   case 'leaveScans':editing.leave();break
   case 'finishBatch':
    if(queue.length){
     if(draft){askToDiscard('finish');break}
     confirmAction=null;detailsAt(0);break
    }
    // Normal batch mode saves each card immediately.
   case 'return':
    if(editing){editing.leave();break}
    if(draft){format=draft.format;batch=draft.batch;defer=draft.defer;draft=null;review();pause()}
    else if(root.querySelector('.review')){
     const [from,title]=root.querySelectorAll('.editfields input')
     if(from&&title){nameValue=from.value;titleValue=title.value}
     draft={format,batch,defer};choose()
    }else if(queue.length)guardBatch()
    else leaveScanner()
    break
   case 'resume':
    format=draft.format;batch=draft.batch;defer=draft.defer;draft=null
    review();break
   case 'discard':{
    const exit=confirmAction==='close'||confirmAction==='batch',finish=confirmAction==='finish'
    const draftExit=draft&&queue.length
    draft=null;confirmAction=null
    if(finish){resetScan();detailsAt(0)}
    else if(exit&&draftExit){resetScan();guardBatch()}
    else if(exit)leaveScanner()
    else{resetScan();lens()}
    break
   }
   case 'batch':batch=!batch;choose();root.querySelector('[data-do=batch]').focus({preventScroll:true});break
   case 'defer':defer=!defer;button.setAttribute('aria-checked',defer);break
   case 'start':if(draft)askToDiscard('start');else lens();break
   case 'one':releasePair();lens();break
   case 'both':if(offerPair())lens(true);break
   case 'usePair':
    if(!offerPair()||pending?.pages?.length!==2)break
    if(!demo){
     const {file,src,turn,split:{pages,auto}}=pending
     window.DraftCloud?.benchmark?.({src,file,turn,pages,auto,format})
    }
    // Independent object URLs to the same File let us retake one side
    // without invalidating the other side's original.
    for(const [i,page] of pending.pages.entries()){
     const src=i?URL.createObjectURL(pending.file):pending.src
     urls.add(src)
     images[idx]=src;turns[idx]=page.turn;crops[idx]=page.crop;idx++
    }
    pending=null;if(idx===faces.length)review();else lens();break
   case 'spinPair':
    releasePair(true)
    pending.turn=(pending.turn+1)%4;pending.split=null;splitInside(pending,'rotate');break
   case 'resetPair':
    pending.split.pages=pending.split.auto?.pages||pending.split.outline||FoldEditor.suggested(format==='top')
    splitInside(pending,'resume');break
   case 'splitPair':splitInside(pending,'apply');break
   case 'retakePair':releasePair();lens(true);break
   case 'retryPair':splitInside(pending);break
   case 'spin':
    pending.turn=(pending.turn+1)%4;previewPhoto();break
   case 'trimCheck':case 'trim':{
    stopCrop=window.openCrop({panel,name:adding?'New insert':names()[idx],hint:currentSide(),src:pending.src,turn:pending.turn,previous:pending.crop,finish:result=>{
     stopCrop=null
     if(result!==undefined){
      pending.needsCheck=false
      release(pending.crop?.url);pending.crop=null
      if(result){
       const url=URL.createObjectURL(result.blob);urls.add(url)
       pending.crop={url,points:result.points,turn:result.turn}
      }
     }
     previewPhoto()
    }})
    break
   }
   case 'use':acceptPhoto();break
   case 'closePreview':closePreview();break
   case 'deletePhoto':askToDelete();break
   case 'deleteConfirmed':
    // Stage the deletion until a replacement is accepted. Back or Undo delete
    // restores the exact source, rotation and crop without re-encoding.
    undoDelete=true
    idx=previewIndex;previewIndex=-1;retaking=true;lens();break
   case 'replace':idx=previewIndex;previewIndex=-1;retaking=true;lens();break
   case 'backToCamera':
   case 'cancel':
    if(confirmAction){confirmAction=null;choose()}
    else if(root.querySelector('[data-do=deleteConfirmed]'))inspectPhoto(previewIndex)
    else if(previewIndex!==-1)closePreview()
    else if(pending?.pages){releasePair(true);splitInside(pending,'resume')}
    else if(pending?.file){releasePair();lens(true)}
    else if(pending){release(pending.src);release(pending.crop?.url);pending=null;lens()}
    else if(undoDelete){undoDelete=false;review();panel.scrollTop=reviewScroll}
    else if(adding){adding=false;review()}
    else if(retaking){if(atBack()&&!images[idx]){faces.pop();idx=faces.length-1}review()}
    else if(images.length)pause()
    else choose()
    break
   case 'file':case 'camera':root.querySelector('[data-source="'+a+'"]').click();break
   case 'retake':idx=0;retaking=false;lens();break
   case 'organize':{
    const [sender,title]=root.querySelectorAll('input')
    nameValue=sender.value;titleValue=title.value
    const c={date:'',...details,...contacts(nameValue),title:titleValue,images:images.map((_,i)=>display(i))}
    if(!nameValue.trim()&&!details.senders?.length){c.sender='';c.senders=[]}
    window.organizeCard(c,{pending:true,turn:angle(0),back:review,save:updated=>{
     details=updated;nameValue=details.sender;titleValue=details.title;review()
    }})
    attachPause()
    break
   }
   case 'save':save();break
   case 'details':window.route('details',created);break
   case 'view':window.route('viewer',created);break
   case 'another':window.route('scan');break
   case 'done':
    if(!demo&&stored&&!window.previewPreferences.get().discovery)window.Onboarding.discovery(()=>window.route('home'))
    else window.route('home')
    break
  }
 }
 if(editing){
  const c=editing.card
  format=c.format
  images=c.images.slice()
  faces=(c.faceNames||baseFaces()).map(label=>/^Insert [0-9]+$/.test(label)?'Insert':label)
  crops=images.map(()=>null);turns=images.map(()=>0)
  review()
 }else if(stored)showSaved()
 else if(cloud){
  const state=cloud.state
  ;({initialAlbum,format,batch,defer,count,images,turns,crops,faces,idx,retaking,adding,details,nameValue,titleValue,pending}=state)
  queue.push(...state.queue.map(card=>({card})))
  for(const url of [...images,...crops.map(c=>c?.url),pending?.src,pending?.crop?.url])if(url)urls.add(url)
  if(state.stage==='batchDetails')detailsAt(state.step)
  else if(state.stage==='choose')choose()
  else if(state.stage==='lens')lens(state.paired)
  else if(state.stage==='pending'){
   if(pending.both){
    const current=pending
    fetch(current.src).then(r=>r.blob()).then(file=>{
     if(!active||current!==pending)return
     current.file=file;splitInside(current,current.split?'resume':'detect')
    })
   }else previewPhoto()
  }else{
   review()
   if(state.stage==='organize')root.querySelector('[data-do=organize]').click()
  }
 }else choose()
}
})()
