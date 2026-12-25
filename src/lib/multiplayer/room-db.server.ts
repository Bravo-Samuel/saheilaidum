import { Pool, types } from "pg";
import type { Sql } from "../db";

let sql: Sql | undefined;
/** Dedicated room-only login. Never use the app's owner or notification database connection. */
export async function getRoomSql(): Promise<Sql> {
  if (sql) return sql;
  const connectionString=process.env.SAHEI_ROOM_DATABASE_URL?.trim();
  const ca=process.env.SAHEI_ROOM_DATABASE_CA?.trim();
  if(!connectionString || !ca) throw new Error("Shared room service unavailable");
  const url=new URL(connectionString);
  if(!["postgres:","postgresql:"].includes(url.protocol) || [...url.searchParams.keys()].some(k=>/^ssl/i.test(k))) throw new Error("Invalid room connection configuration");
  types.setTypeParser(20,Number);
  const pool=new Pool({connectionString,ssl:{ca,rejectUnauthorized:true},max:2,connectionTimeoutMillis:5000,idleTimeoutMillis:10000,statement_timeout:5000});
  const run=async<T>(query:string,params?:unknown[])=> (await pool.query(query,params)).rows as T[];
  const adapter=(async<T>(strings:TemplateStringsArray,...values:unknown[])=>{
    let query=strings[0];for(let i=0;i<values.length;i++)query+=`$${i+1}${strings[i+1]}`;
    return run<T>(query,values);
  }) as Sql;
  adapter.query=run;
  sql=adapter;
  return adapter;
}
