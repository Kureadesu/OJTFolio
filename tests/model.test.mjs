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
