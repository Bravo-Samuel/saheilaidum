import assert from "node:assert/strict";
import {test} from "node:test";
import {makeRoomKeys,roomSafetyCode} from "./room-crypto.ts";
import {validateChat,chatEnvelope,CHAT_MAX_LENGTH} from "./chat-delivery.ts";
test("safety fingerprint is identical on both endpoints, independent of key property order",async()=>{
 const [a,b,c]=await Promise.all([makeRoomKeys(),makeRoomKeys(),makeRoomKeys()]);
 const first={id:"A",key:a.publicKey}, second={id:"B",key:b.publicKey};
 const fingerprint=await roomSafetyCode("ABC234",first,second);
 assert.match(fingerprint,/^[A-F0-9]{4}( [A-F0-9]{4}){5}$/);
 assert.equal(fingerprint,await roomSafetyCode("ABC234",second,first));
 assert.notEqual(fingerprint,await roomSafetyCode("ABC234",first,{id:"B",key:c.publicKey}));
 assert.notEqual(fingerprint,await roomSafetyCode("ABC235",first,second));
 assert.notEqual(fingerprint,await roomSafetyCode("ABC234",first,{id:"C",key:b.publicKey}));
});
test("validate exact member, ID, length, text and timestamp; local status removed",()=>{
 const envelope={id:"sample-id",from:"peer",text:"dummy",at:Date.now(),delivery:"delivered" as const};
 assert.equal(validateChat(envelope,"peer"),true);
 assert.deepEqual(chatEnvelope(envelope),{id:envelope.id,from:"peer",text:"dummy",at:envelope.at});
 for(const v of [null,{...envelope,from:"other"},{...envelope,id:"bad id"},{...envelope,text:" "},{...envelope,text:"x".repeat(CHAT_MAX_LENGTH+1)},{...envelope,at:NaN}])assert.equal(validateChat(v,"peer"),false);
});
