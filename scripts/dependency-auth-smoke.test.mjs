import test from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { betterAuth } from "better-auth";
import { memoryAdapter } from "better-auth/adapters/memory";
import { genericOAuth } from "better-auth/plugins";
import { createAuthClient } from "better-auth/client";

// A self-contained in-memory package/API compatibility smoke test.
// No live broker, identity, database, credentials, or network call.
test("patched Better Auth supports social initiation and rejects unknown provider", async()=>{
  const base="http://localhost:8080";
  const api=betterAuth({
    baseURL:base, secret:randomBytes(32).toString("hex"),
    database:memoryAdapter({user:[],session:[],account:[],verification:[]}),
    trustedOrigins:[base],
    plugins:[genericOAuth({config:[{
      providerId:"synthetic-identity",clientId:"synthetic-id",clientSecret:"synthetic-not-real",
      authorizationUrl:"https://broker.invalid/authorize",
      tokenUrl:"https://broker.invalid/token",
      userInfoUrl:"https://broker.invalid/userinfo", scopes:["openid","profile","email"],pkce:true,
    }]})],
  });
  const headers=new Headers({origin:base});
  const r=await api.api.signInSocial({body:{provider:"synthetic-identity",callbackURL:base+"/",disableRedirect:true},headers,asResponse:true});
  assert.equal(r.status,200);
  const result=await r.json();const target=new URL(result.url);
  assert.equal(target.origin,"https://broker.invalid");
  assert.equal(target.searchParams.get("redirect_uri"),base+"/api/auth/callback/synthetic-identity");
  assert.ok(target.searchParams.get("state"));
  assert.ok(target.searchParams.get("code_challenge"));
  const bad=await api.api.signInSocial({body:{provider:"unknown-synthetic",callbackURL:base+"/",disableRedirect:true},headers,asResponse:true});
  assert.ok(bad.status>=400);
  const client=createAuthClient({baseURL:base,fetchOptions:{customFetchImpl:async (url,init)=>api.handler(new Request(url,init))}});
  assert.equal(typeof client.signIn.social,"function");
  const anonymous=await api.api.getSession({headers});
  assert.equal(anonymous,null);
});

test("patched Better Auth local synthetic account session and sign-out", async()=>{
  const base="http://localhost:8080";
  const api=betterAuth({baseURL:base,secret:randomBytes(32).toString("hex"),
    database:memoryAdapter({user:[],session:[],account:[],verification:[]}),
    trustedOrigins:[base],emailAndPassword:{enabled:true}
  });
  const email="synthetic@example.invalid",password=randomBytes(24).toString("hex");
  const headers=new Headers({origin:base});
  const signup=await api.api.signUpEmail({body:{name:"Synthetic",email,password},headers,asResponse:true});
  assert.equal(signup.status,200);
  const cookie=signup.headers.getSetCookie().map(x=>x.split(";")[0]).join("; ");
  assert.ok(cookie);
  const signed=new Headers({origin:base,cookie});
  assert.equal((await api.api.getSession({headers:signed}))?.user.email,email);
  const wrong=await api.api.signInEmail({body:{email,password:"incorrect-synthetic"},headers,asResponse:true});
  assert.ok(wrong.status>=400);
  const good=await api.api.signInEmail({body:{email,password},headers,asResponse:true});
  assert.equal(good.status,200);
  const logout=await api.api.signOut({headers:signed,asResponse:true});
  assert.equal(logout.status,200);
  assert.equal(await api.api.getSession({headers:signed}),null);
});
