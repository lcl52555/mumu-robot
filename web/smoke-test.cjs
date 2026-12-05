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
vm.runInNewContext(source,{
  document:doc, performance:{now:()=>now},requestAnimationFrame:f=>{next=f},
  addEventListener:(n,f)=>{globals[n]=f},HTMLInputElement:class {},
});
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
console.log("PASS: actual inline script, motion and speed, watchdog exactly 500 simulated ms, reconnect without auto-resumption, emergency lockout, pointer cancel, blur, reset");
