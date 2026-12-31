import {createClient} from "npm:@supabase/supabase-js@2.118.0";
import {retailAction} from "./retailEdge.mjs";
const url=Deno.env.get("SUPABASE_URL")||"",key=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")||"";
const headers={"Content-Type":"application/json","Cache-Control":"no-store","Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"apikey,content-type,authorization","Access-Control-Allow-Methods":"POST,OPTIONS"};
const json=(status:number,data:unknown)=>new Response(JSON.stringify(data),{status,headers});
const sha256=async(s:string)=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(s))),x=>x.toString(16).padStart(2,"0")).join("");
const db=url&&key?createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}}):null;
Deno.serve(async req=>{
 if(req.method==="OPTIONS")return new Response(null,{status:204,headers});
 if(req.method!=="POST"||!db)return json(405,{ok:false,error:"unavailable"});
 try{
  const body=await req.text();
  if(body.length>4096)return json(413,{ok:false,error:"too large"});
  return await retailAction({db,sha256,json},JSON.parse(body));
 }catch{return json(503,{ok:false,error:"retail unavailable"});}
});
