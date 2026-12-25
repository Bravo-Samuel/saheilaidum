export type RoomPublicKey = {kty:"EC";crv:"P-256";x:string;y:string};
export type EncryptedPacket = {nonce:string;ciphertext:string};
const enc=new TextEncoder();
const dec=new TextDecoder();
const b64=(bytes:Uint8Array)=> {
  let s="";for(let off=0;off<bytes.length;off+=8192)s+=String.fromCharCode(...bytes.subarray(off,off+8192));
  return btoa(s);
};
const unb64=(s:string)=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
export async function makeRoomKeys() {
  const keyPair=await crypto.subtle.generateKey({name:"ECDH",namedCurve:"P-256"},true,["deriveBits"]);
  const privateKey=await crypto.subtle.exportKey("jwk",keyPair.privateKey);
  const pub=await crypto.subtle.exportKey("jwk",keyPair.publicKey);
  const publicKey:RoomPublicKey={kty:"EC",crv:"P-256",x:pub.x!,y:pub.y!};
  return {privateKey,publicKey};
}
export async function deriveRoomKey(privateJwk:JsonWebKey, peer:RoomPublicKey, code:string, memberA:string, memberB:string) {
  const privateKey=await crypto.subtle.importKey("jwk",privateJwk,{name:"ECDH",namedCurve:"P-256"},false,["deriveBits"]);
  const peerKey=await crypto.subtle.importKey("jwk",peer,{name:"ECDH",namedCurve:"P-256"},false,[]);
  const bits=await crypto.subtle.deriveBits({name:"ECDH",public:peerKey},privateKey,256);
  const raw=await crypto.subtle.importKey("raw",bits,"HKDF",false,["deriveKey"]);
  const members=[memberA,memberB].sort().join("|");
  return crypto.subtle.deriveKey({name:"HKDF",hash:"SHA-256",salt:enc.encode("saheilaidum-room-v2:"+code),info:enc.encode(members)},raw,{name:"AES-GCM",length:256},false,["encrypt","decrypt"]);
}
function aad(code:string,from:string,to:string){return enc.encode(JSON.stringify(["saheilaidum-v2",code,from,to]));}
export async function encryptPacket(key:CryptoKey, code:string,from:string,to:string,data:unknown):Promise<EncryptedPacket>{
  const nonce=crypto.getRandomValues(new Uint8Array(12));
  const cipher=await crypto.subtle.encrypt({name:"AES-GCM",iv:nonce,additionalData:aad(code,from,to)},key,enc.encode(JSON.stringify(data)));
  return {nonce:b64(nonce),ciphertext:b64(new Uint8Array(cipher))};
}
export async function decryptPacket(key:CryptoKey,code:string,from:string,to:string,packet:EncryptedPacket):Promise<unknown>{
  const data=await crypto.subtle.decrypt({name:"AES-GCM",iv:unb64(packet.nonce),additionalData:aad(code,from,to)},key,unb64(packet.ciphertext));
  return JSON.parse(dec.decode(data));
}
