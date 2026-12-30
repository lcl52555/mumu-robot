const {readFileSync} = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const assert = require("node:assert/strict");
const source = readFileSync(path.join(__dirname, "index.html"), "utf8").match(/<script>([\s\S]+)<\/script>/)[1];
const fakeCanvas = new Proxy({}, {get: (o,k)=>o[k]??(()=>{})});
const node = () => ({
  textContent: "", handlers: {}, dataset: {}, classList:{toggle(){}},
  addEventListener(n,f){this.handlers[n]=f},setPointerCapture(){},setAttribute(){},
  getContext(){return fakeCanvas},
});
const controls = ["up","down","left","right"].map(d=>({...node(),dataset:{dir:d}}));
const els = new Map();
const doc = {
  hidden: false, handlers: {},
  querySelectorAll:()=>controls,
  getElementById(i){if(!els.has(i))els.set(i,node());return els.get(i)},
  addEventListener(n,f){this.handlers[n]=f}
};
let now = 0,next;
const globals = {};
const el = i => doc.getElementById(i);
el("power").value = "45";
const context=vm.createContext({
  document:doc, performance:{now:()=>now},requestAnimationFrame:f=>{next=f},
  addEventListener:(n,f)=>{globals[n]=f},HTMLInputElement:class {},
});
vm.runInContext(readFileSync(path.join(__dirname,"control.js"),"utf8"),context);
const original = context.MumuControl;
const trace = process.env.MUMU_TRACE_FILE ? [] : null;
if (trace) {
  const { traceReceiver } = require("../tests/safety-trace.cjs");
  context.MumuControl = { ...original, createController: (options) =>
    original.createController({ ...options, receiver: traceReceiver(original.createReceiver(), trace) })
  };
}
vm.runInContext(source,context);
const frame = (ms=16) => {now+=ms; next(now)};
const key = (e,code,repeat=false)=>globals[e]({code,repeat,preventDefault(){}});
const check = (id,v)=>assert.equal(el(id).textContent,v);
frame();check("motion","已停止");check("safe","保护待命");
key("keydown","KeyW");for(let i=0;i<10;i++)frame();
check("motion","前进");assert(+el("ry").textContent<173);
key("keyup","KeyW");frame();check("motion","已停止");
for(const [code,d] of [["ArrowLeft","左转"],["KeyD","右转"],["ArrowDown","后退"]]){
 key("keydown",code);frame();check("motion",d);key("keyup",code);frame();check("motion","已停止");
}
el("power").value="0";el("power").oninput();key("keydown","KeyW");frame();check("motion","已停止");check("speed","0%");key("keyup","KeyW");
el("power").value="70";el("power").oninput();key("keydown","KeyW");frame();check("motion","前进");
el("disconnect").onclick();frame(499);check("safe","等待心跳超时");check("motion","前进");frame(1);check("safe","超时已停车");check("motion","已停止");
el("disconnect").onclick();frame();check("link","已连接");key("keydown","KeyW",true);frame();check("motion","已停止");key("keyup","KeyW");
key("keydown","Space");frame();check("safe","急停已锁定");key("keydown","KeyW");frame();check("motion","已停止");el("stop").onclick();
const up=controls[0];up.handlers.pointerdown({button:0,currentTarget:up,pointerId:47,preventDefault(){}});frame();check("motion","前进");up.handlers.pointercancel({pointerId:47});frame();check("motion","已停止");
key("keydown","KeyW");frame();globals.blur();frame();check("motion","已停止");
el("reset").onclick();frame();check("rx","320");check("ry","173");check("trip","0.0 m");
if (trace) require("node:fs").writeFileSync(process.env.MUMU_TRACE_FILE, trace.join("\n") + "\n");
if (!trace) {
  const pressEnter = () => up.handlers.keydown({code:"Enter",repeat:false,preventDefault(){}});
  pressEnter();frame();check("motion","前进");
  up.handlers.keyup({code:"Enter"});frame();check("motion","已停止");
  pressEnter();frame();check("motion","前进");
  up.handlers.blur?.();frame();
  assert.equal(el("motion").textContent,"已停止","focused direction button stops when focus leaves");
  up.handlers.keydown({code:"Enter",repeat:true,preventDefault(){}});frame();check("motion","已停止");
  pressEnter();frame();check("motion","前进");
  key("keyup","Enter");frame();
  assert.equal(el("motion").textContent,"已停止","window Enter release clears the button's hold");
  el("reset").onclick();frame();
  for(const [drive,turn,moving,turning,combined,sign,first] of [
    ["KeyW","KeyA","前进","左转","前进并左转",-1,"drive"],
    ["ArrowUp","ArrowRight","前进","右转","前进并右转",-1,"turn"],
    ["KeyS","KeyA","后退","左转","后退并左转",1,"drive"],
    ["ArrowDown","ArrowRight","后退","右转","后退并右转",1,"turn"],
  ]){
    const y=+el("ry").textContent;
    key("keydown",first==="drive"?drive:turn);key("keydown",first==="drive"?turn:drive);
    for(let i=0;i<16;i++)frame();
    check("motion",combined);
    assert(sign*(+el("ry").textContent-y)>5,"combined input must translate");
    assert.notEqual(+el("rx").textContent,320,"combined input must turn");
    key("keyup",turn);frame();check("motion",moving);
    key("keydown",turn);key("keyup",drive);frame();check("motion",turning);
    key("keyup",turn);frame();check("motion","已停止");
    el("reset").onclick();frame();
  }
  const right=controls[3];
  const press=(control,pointerId)=>control.handlers.pointerdown({button:0,currentTarget:control,pointerId,preventDefault(){}});
  press(up,47);press(right,48);frame();check("motion","前进并右转");
  right.handlers.pointercancel({pointerId:48});frame();check("motion","前进");
  up.handlers.lostpointercapture({pointerId:47});frame();check("motion","已停止");
  key("keydown","KeyW");key("keydown","KeyA");frame();check("motion","前进并左转");
  el("disconnect").onclick();frame(499);check("motion","前进并左转");frame(1);check("motion","已停止");
  el("disconnect").onclick();key("keydown","KeyW",true);key("keydown","KeyA",true);
  frame();check("motion","已停止");key("keyup","KeyW");key("keyup","KeyA");
  key("keydown","KeyS");key("keydown","KeyD");frame();check("motion","后退并右转");
  key("keydown","Space");frame();check("motion","已停止");check("safe","急停已锁定");
  key("keyup","KeyS");key("keyup","KeyD");el("stop").onclick();frame();check("motion","已停止");
  const slider=vm.runInContext("new HTMLInputElement()",context);
  let prevented=false;
  const sliderKey=(code,repeat=false)=>{prevented=false;globals.keydown({code,repeat,target:slider,preventDefault(){prevented=true}})};
  sliderKey("ArrowRight");frame();check("motion","已停止");assert.equal(prevented,false);
  key("keydown","KeyW");key("keydown","KeyA");frame();check("motion","前进并左转");
  sliderKey("Space");frame();assert.equal(prevented,true);check("motion","已停止");check("safe","急停已锁定");
  sliderKey("Space",true);frame();check("safe","急停已锁定");
  el("stop").onclick();key("keydown","KeyW",true);key("keydown","KeyA",true);frame();check("motion","已停止");
  key("keyup","KeyW");key("keyup","KeyA");

  // Hiding the tab clears held keys without changing the target slider.
  el("power").value="70";el("power").oninput();
  key("keydown","KeyW");key("keydown","KeyA");frame();check("motion","前进并左转");
  doc.hidden=true;doc.handlers.visibilitychange();
  doc.hidden=false;doc.handlers.visibilitychange();
  key("keydown","KeyW",true);key("keydown","KeyA",true);frame();
  check("motion","已停止");check("speed","70%");check("link","已连接");
  key("keyup","KeyW");key("keyup","KeyA");
  key("keydown","KeyW");frame();check("motion","前进");
  doc.hidden=true;doc.handlers.visibilitychange();
  doc.hidden=false;doc.handlers.visibilitychange();
  frame(650);check("motion","已停止");check("safe","超时已停车");
  el("disconnect").onclick();frame();
  check("motion","已停止");check("link","已连接");check("speed","70%");
  key("keyup","KeyW");
  console.log("PASS: visibility change clears held keys; reconnect stays stopped and target slider is unchanged.");

  // Zero cancels old direction holds, including those entered at zero.
  const setPower=value=>{el("power").value=String(value);el("power").oninput();frame()};
  setPower(45);key("keydown","KeyW");frame();check("motion","前进");
  setPower(35);check("motion","前进");check("speed","35%");
  setPower(0);check("motion","已停止");
  setPower(45);key("keydown","KeyW",true);frame();check("motion","已停止");
  key("keyup","KeyW");key("keydown","KeyW");frame();check("motion","前进");
  key("keyup","KeyW");frame();
  setPower(0);key("keydown","KeyW");frame();check("motion","已停止");
  setPower(45);key("keydown","KeyW",true);frame();check("motion","已停止");
  key("keyup","KeyW");key("keydown","KeyW");frame();check("motion","前进");
  key("keyup","KeyW");frame();
  press(up,47);press(right,48);frame();check("motion","前进并右转");
  setPower(0);check("motion","已停止");setPower(45);check("motion","已停止");
  up.handlers.pointerup({pointerId:47});right.handlers.pointerup({pointerId:48});
  press(up,49);press(right,50);frame();check("motion","前进并右转");
  up.handlers.pointerup({pointerId:49});right.handlers.pointerup({pointerId:50});frame();check("motion","已停止");
  console.log("PASS: crossing zero clears old keyboard/touch input; positive adjustment preserves motion.");

  // The watchdog starts with the last accepted command, not the disconnect click.
  key("keydown","KeyW");key("keydown","KeyA");frame();check("motion","前进并左转");
  now+=48;el("disconnect").onclick();
  frame(451);check("motion","前进并左转");check("safe","等待心跳超时");
  frame(1);check("motion","已停止");check("safe","超时已停车");
  el("disconnect").onclick();frame();key("keyup","KeyW");key("keyup","KeyA");
  key("keydown","KeyW");key("keydown","KeyA");frame();check("motion","前进并左转");
  now+=48;el("disconnect").onclick();frame(15);check("motion","前进并左转");
  el("disconnect").onclick();key("keydown","KeyW",true);key("keydown","KeyA",true);
  frame();check("motion","已停止");check("link","已连接");
  key("keyup","KeyW");key("keyup","KeyA");key("keydown","KeyW");frame();check("motion","前进");
  key("keyup","KeyW");frame();check("motion","已停止");
  console.log("PASS: deadline follows last accepted command; early reconnect needs fresh input.");

}
const X = original;
const direct=X.createController();
assert.equal(direct.update(0,"up",0.7).power,0.7);
direct.toggleLink(0);
assert.equal(direct.update(499,"right",0.1).direction,"up");
assert.equal(direct.update(499,"right",0.1).power,0.7);
assert.equal(direct.update(500,"right",0.1).direction,"stop");
direct.toggleLink(500);
assert.equal(direct.update(501,undefined,0.7).direction,"stop");
assert.equal(direct.update(502,"left",NaN).direction,"stop");
assert.equal(direct.update(503,"left",20).power,1);
direct.toggleEmergency();
assert.equal(direct.update(504,"left",0.7).direction,"stop");
direct.toggleEmergency();
assert.equal(direct.update(505,undefined,0.7).direction,"stop");
console.log("PASS: UI and controller; 500 ms watchdog, frozen command while disconnected, no resumption, emergency lock, pointer cancel, blur, Enter release, reset");

const rx=X.createReceiver();
const packet=(session,seq,direction="up",power=.6)=>({session,seq,direction,power});
assert.equal(rx.sample(0).direction,"stop");
assert.equal(rx.receive(packet(1,1),0),false);
assert.equal(rx.openSession(1),true);
assert.equal(rx.receive(packet(1,2),10),true);
assert.equal(rx.receive(packet(1,2,"left"),100),false); // duplicate
assert.equal(rx.receive(packet(1,1,"right"),150),false); // out-of-order
assert.equal(rx.receive(packet(2,3),200),false); // wrong session
assert.equal(rx.receive(packet(1,3,"teleport"),250),false);
assert.equal(rx.receive(packet(1,3,"down",1.2),300),false);
assert.equal(rx.receive(packet(1,3,"up",NaN),400),false);
assert.equal(rx.receive(packet(1,3),9),false); // time rollback
assert.equal(rx.sample(509).direction,"up");
assert.equal(rx.receive(packet(1,3),510),false); // endpoint deadline before accept
assert.equal(rx.sample(510).direction,"stop");
assert.equal(rx.receive(packet(1,4),600),false); // late packet cannot restart an expired session
assert.equal(rx.openSession(1),false);
assert.equal(rx.openSession(2),true);
assert.equal(rx.sample(601).direction,"stop");
assert.equal(rx.receive(packet(1,99),602),false); // previous session even with higher seq
assert.equal(rx.receive(packet(2,1,"left",.8),603),true);
assert.equal(rx.receive(packet(2,2,"stop",0),604),true);
assert.equal(rx.sample(604).direction,"stop");
const paused=X.createController();
assert.equal(paused.update(0,"up",.5).direction,"up");
assert.equal(paused.update(500,"up",.5).direction,"stop");
assert.equal(paused.state,"offline");
console.log("PASS: receiver rejects duplicate, out-of-order, malformed and old-session packets; invalid traffic cannot extend timeout.");
