import test from "node:test"
import assert from "node:assert/strict"
import {fresh, sample, add, newWeek, scan, hours, status, sections} from "../lib/model.ts"

test("the supplied outline has 8 initial, 6 commencement and 3 completion items",()=>{
 assert.deepEqual(sections.map(group=>group.items.length),[8,6,3])
 assert.deepEqual(sections[1].items.map(([key])=>key),['accept','A','B','time','C','photos'])
})
test("a new student has no example data",()=>{
 const data=fresh()
 assert.equal(data.profile.first,'')
 assert.equal(data.weeks.length+data.docs.length+data.checked.length,0)
})
test("new weeks follow the latest week across calendar boundaries",()=>{
 const s=fresh()
 s.profile.start='2026-12-28'
 s.weeks.push(newWeek(s))
 assert.equal(s.weeks[0].end,'2027-01-01')
 assert.equal(newWeek(s).start,'2027-01-04')
 assert.equal(add('2028-02-28',1),'2028-02-29')
})
test("decimal hours count across groups",()=>{
 const w=newWeek(fresh())
 w.days[0].tasks=[{hours:"6.5"},{hours:"1.5"}]
 assert.equal(hours(w),8)
})
test("scans are specific to one week and one appendix",()=>{
 const s=sample(),[draft,final,other]=s.weeks
 assert.equal(status(s,draft),'Draft')
 assert.equal(status(s,final),'Finalized')
 s.docs.push({key:'A',week:final.id})
 assert.equal(status(s,final),'Partial')
 assert.equal(scan(s,other,'A'),undefined)
 s.docs.push({key:'B',week:final.id})
 assert.equal(status(s,final),'Scanned')
 assert.equal(status(s,other),'Finalized')
})

import {appendixFields} from "../lib/model.ts"
test("report fields use short weekly dates and separate name columns",()=>{
 const p={...sample().profile,first:"Ana María",middle:"López",last:"Cruz"}
 const period={start:'2026-01-05',end:'2026-01-09',monitor:'2026-01-10'}
 const a=appendixFields(p,period)
 assert.deepEqual([a.last,a.first,a.middle],['Cruz','Ana María','López'])
 assert.deepEqual([a.start,a.end,a.review],['Jan 5','Jan 9','Jan 10'])
 assert.equal(appendixFields(p,period,true).review,"Jan 5–9")
 assert.equal(appendixFields(p,{...period,start:'2025-12-30',end:'2026-01-02'},true).review,"Dec 30–Jan 2")
})
test("a prefilled monthly evaluation can leave the dates blank",()=>{
 const c=appendixFields(sample().profile,{start:"",end:"",monitor:""})
 assert.deepEqual([c.start,c.end,c.review,c.middle],["","","",""])
})

import {romanPage} from "../lib/model.ts"
test("front matter counts the inner title as i and handles longer narratives",()=>{
 assert.deepEqual([1,2,3,4,5,9,14,40,49].map(romanPage),["i","ii","iii","iv","v","ix","xiv","xl","xlix"])
 assert.throws(()=>romanPage(0),RangeError)
})

import {progress,eligibleChecks,done} from "../lib/checklist.ts"
test("DTR requires distinct months, without counting legacy files or replacements twice",()=>{
 const s=fresh()
 s.docs=["","2026-01","2026-01","2026-02","2026-03","2026-13"].map((month,i)=>({month,key:"time",id:String(i)}))
 assert.equal(progress(s,"time").count,3)
 assert.equal(progress(s,"time").ready,false)
 s.docs.push({month:"2026-04",key:"time",id:"four"})
 assert.equal(progress(s,"time").ready,true)
 assert.equal(done(s,"time"),false)
 s.checked=["time","print"]
 assert.equal(done(s,"time"),true)
 s.docs.pop()
 assert.deepEqual(eligibleChecks(s),["print"])
})
test("A needs 16 distinct finalized weeks with scans, B is independent",()=>{
 const s=fresh()
 s.weeks=Array.from({length:16},(_,i)=>({id:String(i),snapshot:{}}))
 assert.equal(progress(s,"A").count,0)
 s.docs=s.weeks.map(w=>({week:w.id,key:"A",id:w.id}))
 s.docs.push({...s.docs[0],id:"copy"})
 assert.equal(progress(s,"A").count,16)
 assert.equal(progress(s,"A").ready,true)
 assert.equal(progress(s,"B").ready,false)
 delete s.weeks[15].snapshot
 assert.equal(progress(s,"A").ready,false)
 assert.equal(progress(s,"accept").ready,false)
 assert.equal(progress(s,"interview").ready,true)
})
