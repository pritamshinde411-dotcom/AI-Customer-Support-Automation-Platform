import express from "express";
import cors from "cors";
import mongoose from "mongoose";
import dotenv from "dotenv";
import { randomUUID } from "node:crypto";
dotenv.config();

const app = express();
app.use(cors());
app.use(express.json({limit:"200kb"}));

const schema = new mongoose.Schema({
 ticketNumber:{type:String,unique:true}, customerName:{type:String,default:"Guest Customer"},
 customerEmail:{type:String,default:""}, subject:{type:String,required:true}, message:{type:String,required:true},
 category:{type:String,default:"General"}, priority:{type:String,default:"Low"},
 sentiment:{type:String,default:"Neutral"}, status:{type:String,default:"Open"},
 suggestedReply:{type:String,default:""}, aiMode:{type:String,default:"fallback"},
 escalated:{type:Boolean,default:false}, createdAt:{type:Date,default:Date.now}, updatedAt:{type:Date,default:Date.now}
});
const Ticket = mongoose.model("Ticket",schema);
const AI_URL = process.env.AI_SERVICE_URL || "http://127.0.0.1:8000";

async function analyzeMessage(message, customerName="Customer") {
 try {
  const r=await fetch(`${AI_URL}/analyze`,{method:"POST",headers:{"Content-Type":"application/json"},
   body:JSON.stringify({message,customer_name:customerName}),signal:AbortSignal.timeout(12000)});
  if(!r.ok) throw Error("AI unavailable");
  return await r.json();
 } catch {
  const t=message.toLowerCase();
  const category=/refund|payment|invoice|charged/.test(t)?"Billing":/delivery|shipping|order|tracking/.test(t)?"Shipping":/error|bug|crash|login|not working/.test(t)?"Technical":"General";
  return {category,priority:/urgent|asap|fraud|stolen|charged twice/.test(t)?"High":"Medium",
   sentiment:/angry|terrible|unhappy|frustrated|worst/.test(t)?"Negative":"Neutral",
   suggestedReply:"Thank you for contacting support. We have recorded your request for review. Never share passwords, OTPs, or card details.",
   aiMode:"fallback"};
}
}
app.get("/api/health",(_req,res)=>res.json({status:"ok",service:"node-api"}));
app.get("/api/tickets",async(req,res)=>{
 try {
  const f={};
  if(req.query.status&&req.query.status!=="All") f.status=req.query.status;
  if(req.query.priority&&req.query.priority!=="All") f.priority=req.query.priority;
  if(req.query.q){const q=String(req.query.q).replace(/[.*+?^${}()|[\]\\]/g,"\\$&");f.$or=[{subject:new RegExp(q,"i")},{message:new RegExp(q,"i")},{ticketNumber:new RegExp(q,"i")}]}
  res.json(await Ticket.find(f).sort({createdAt:-1}).limit(200).lean());
 } catch(e){res.status(500).json({error:"Could not load tickets",detail:e.message})}
});
app.post("/api/tickets",async(req,res)=>{
 try {
  const {subject,message,customerName,customerEmail}=req.body||{};
  if(!subject?.trim()||!message?.trim()) return res.status(400).json({error:"Subject and message are required."});
  if(String(subject).length>160||String(message).length>5000) return res.status(400).json({error:"Subject or message is too long."});
  const ai=await analyzeMessage(message,customerName||"Guest Customer");
  const ticket=await Ticket.create({ticketNumber:`CS-${Date.now().toString().slice(-7)}-${randomUUID().slice(0,4).toUpperCase()}`,
   subject:subject.trim(),message:message.trim(),customerName:(customerName||"Guest Customer").trim(),
   customerEmail:(customerEmail||"").trim(),...ai});
  res.status(201).json(ticket);
 } catch(e){res.status(500).json({error:"Could not create ticket",detail:e.message})}
});
app.get("/api/tickets/:id",async(req,res)=>{
 try{const t=await Ticket.findById(req.params.id);if(!t)return res.status(404).json({error:"Ticket not found"});res.json(t)}
 catch{res.status(400).json({error:"Invalid ticket ID"})}
});
app.patch("/api/tickets/:id",async(req,res)=>{
 try{
  const allowed=["status","priority","category","suggestedReply"];
  const updates=Object.fromEntries(Object.entries(req.body||{}).filter(([k])=>allowed.includes(k)));
  if(updates.status&&!["Open","In Progress","Resolved","Escalated"].includes(updates.status))return res.status(400).json({error:"Invalid status"});
  updates.updatedAt=new Date();
  const t=await Ticket.findByIdAndUpdate(req.params.id,updates,{new:true});
  if(!t)return res.status(404).json({error:"Ticket not found"});res.json(t);
 }catch{res.status(400).json({error:"Could not update ticket"})}
});
app.post("/api/tickets/:id/analyze",async(req,res)=>{
 try{const t=await Ticket.findById(req.params.id);if(!t)return res.status(404).json({error:"Ticket not found"});
  Object.assign(t,await analyzeMessage(t.message,t.customerName),{updatedAt:new Date()});await t.save();res.json(t)}
 catch(e){res.status(500).json({error:"Analysis failed",detail:e.message})}
});
app.post("/api/tickets/:id/escalate",async(req,res)=>{
 try{const t=await Ticket.findByIdAndUpdate(req.params.id,{status:"Escalated",escalated:true,priority:"High",updatedAt:new Date()},{new:true});
  if(!t)return res.status(404).json({error:"Ticket not found"});res.json(t)}
 catch{res.status(400).json({error:"Could not escalate ticket"})}
});
app.post("/api/chat",async(req,res)=>{
 const message=String(req.body?.message||"").trim();if(!message||message.length>3000)return res.status(400).json({error:"Enter a message up to 3000 characters."});
 try{const r=await fetch(`${AI_URL}/chat`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({message}),signal:AbortSignal.timeout(15000)});
  if(!r.ok)throw Error();res.json(await r.json())}
 catch{const a=await analyzeMessage(message);res.json({reply:a.suggestedReply,category:a.category,priority:a.priority,sentiment:a.sentiment})}
});
const port=process.env.PORT||5000;
async function start(){
 try{await mongoose.connect(process.env.MONGODB_URI||"mongodb://127.0.0.1:27017/customer_support",{serverSelectionTimeoutMS:7000});console.log("MongoDB connected")}
 catch(e){console.error("MongoDB connection failed:",e.message);process.exit(1)}
 app.listen(port,()=>console.log(`Customer Support API running at http://localhost:${port}`));
}
start();
