import { chromium } from "playwright";
import assert from "node:assert/strict";
import {mkdir} from "node:fs/promises";
import {join} from "node:path";
const origin=process.env.SAHEI_RC_ORIGIN||"http://127.0.0.1:8872";
if(new URL(origin).hostname!=="127.0.0.1")throw Error("Synthetic test requires local loopback");
const out=process.env.SAHEI_RC_EVIDENCE||"/tmp/saheirc-evidence";
await mkdir(out,{recursive:true});
const custom=process.env.SAHEI_CHROMIUM_MODULE ? (await import(process.env.SAHEI_CHROMIUM_MODULE)).default : null;
const browser=await chromium.launch(custom?{executablePath:await custom.executablePath(),args:custom.args,headless:true}:{headless:true,...(process.env.SAHEI_CHROMIUM_PATH?{executablePath:process.env.SAHEI_CHROMIUM_PATH}:{}),args:["--no-sandbox","--disable-dev-shm-usage"]});
const errors=[];const contexts=[];
const viewports=[{width:320,height:568},{width:390,height:844}];
let a,b;
try{
 for(const viewport of viewports){
  const ctx=await browser.newContext({viewport,isMobile:true,hasTouch:true});
  await ctx.route("**/*",r=>r.request().url().startsWith(origin)?r.continue():r.abort());contexts.push(ctx);
 }
 [a,b]=await Promise.all(contexts.map(c=>c.newPage()));
 for(const p of [a,b])p.on("pageerror",e=>errors.push(e.message));
 for(const [p,n] of [[a,"Synthetic A"],[b,"Synthetic B"]]){
  await p.goto(origin,{waitUntil:"domcontentloaded"});await p.locator("#name").fill(n);await p.getByRole("button",{name:/Continue/}).click();
  await p.getByRole("button",{name:/Create a room/}).waitFor({timeout:30000});
 }
 await a.getByRole("button",{name:/Create a room/}).click();
 await a.getByText("Waiting for them 🌙",{exact:true}).waitFor({timeout:30000});
 const code=await a.locator(".midnight-code-row p").innerText();
 await b.locator("#code").fill("ZZZZZZ");await b.getByRole("button",{name:/Join/}).click();
 await b.getByRole("alert").getByText(/Room code not found/).waitFor({timeout:10000});
 await b.locator("#code").fill(code);await b.getByRole("button",{name:/Join/}).click();
 for(const p of [a,b])await p.getByRole("button",{name:"Codes match"}).waitFor({timeout:30000});
 const fingerprint=await a.getByLabel("Partner safety code").innerText();
 assert.equal(fingerprint,await b.getByLabel("Partner safety code").innerText());
 assert.match(fingerprint,/^[A-F0-9]{4}( [A-F0-9]{4}){5}$/);
 await a.screenshot({path:join(out,"verify-320.png"),fullPage:true});
 await b.screenshot({path:join(out,"verify-390.png"),fullPage:true});
 for(const p of [a,b]){
   await p.getByRole("button",{name:"Chat",exact:true}).click();
   await p.getByPlaceholder("Write to them…").fill("not sent before verification");
   assert.equal(await p.getByRole("button",{name:"Send",exact:true}).isDisabled(),true);
   await p.getByPlaceholder("Write to them…").fill("");
 }
 await a.getByRole("button",{name:"Codes match"}).click();
 assert.equal(await b.getByRole("button",{name:"Codes match"}).isVisible(),true);
 assert.equal(await a.getByRole("button",{name:"Send",exact:true}).isDisabled(),true);
 await b.getByRole("button",{name:"Codes match"}).click();
 for(const p of [a,b])await p.getByText("Together 💞",{exact:true}).waitFor({timeout:30000});
 console.log("PASS room code, wrong invite, matching fingerprints, both confirmations required");
 for(const [p,other,msg] of [[a,b,"Synthetic A ping"],[b,a,"Synthetic B ping"]]){
  await p.getByPlaceholder("Write to them…").fill(msg);await p.getByRole("button",{name:"Send",exact:true}).click();
  await other.getByText(msg,{exact:true}).waitFor({timeout:20000});
  await p.getByLabel("Delivered to partner").last().waitFor({timeout:20000});
  assert.equal(await other.getByText(msg,{exact:true}).count(),1);
 }
 console.log("PASS both directions and acknowledged delivery status");
 await contexts[1].setOffline(true);
 await a.getByPlaceholder("Write to them…").fill("Queued during offline");
 await a.getByRole("button",{name:"Send",exact:true}).click();
 await a.getByLabel("Pending delivery").waitFor({timeout:5000});
 await a.reload({waitUntil:"domcontentloaded"});
 await a.getByRole("button",{name:"Chat",exact:true}).click();
 await a.getByText("Queued during offline",{exact:true}).waitFor({timeout:10000});
 assert.equal(await a.getByLabel("Pending delivery").count(),1);
 await contexts[1].setOffline(false);
 await b.reload({waitUntil:"domcontentloaded"});
 for(const p of [a,b])await p.getByText("Together 💞",{exact:true}).waitFor({timeout:30000});
 await b.getByRole("button",{name:"Chat",exact:true}).click();
 await b.getByText("Queued during offline",{exact:true}).waitFor({timeout:30000});
 await a.getByLabel("Pending delivery").waitFor({state:"detached",timeout:30000});
 assert.equal(await b.getByText("Queued during offline",{exact:true}).count(),1);
 assert.equal(await a.getByLabel("Delivered to partner").count(),2);
 console.log("PASS offline pending persisted on refresh, retry and peer ACK, no duplicate");
 await a.screenshot({path:join(out,"chat-320.png"),fullPage:true});
 await b.screenshot({path:join(out,"chat-390.png"),fullPage:true});
 for(const p of [a,b])await p.getByRole("button",{name:"Home",exact:true}).click();
 await a.getByPlaceholder("A few words is enough 💗").fill("Synthetic daily answer");
 await a.getByRole("button",{name:/Save answer/}).click();
 await b.getByText("Synthetic daily answer",{exact:true}).waitFor({timeout:20000});
 console.log("PASS daily answer still relays");
 await a.getByRole("button",{name:"Chat",exact:true}).click();
 b.on("dialog",d=>d.accept());await b.getByRole("button",{name:"Leave",exact:true}).click();
 await b.getByRole("button",{name:/Create a room/}).waitFor({timeout:15000});
 await a.getByText("Room closed or access expired",{exact:true}).waitFor({timeout:15000});
 assert.equal(await a.getByRole("button",{name:"Send",exact:true}).isDisabled(),true);
 assert.deepEqual(errors,[]);console.log("PASS leave revokes access; no page errors");
} catch(e){console.error("FAIL",e.message);for(const p of [a,b])if(p)console.log((await p.locator("body").innerText().catch(()=>"?")).slice(0,1200));process.exitCode=1;}
finally{await browser.close();}
