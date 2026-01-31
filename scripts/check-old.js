const { PrismaClient } = require('@prisma/client')
const path = require('path')
require('dotenv').config({ path: path.resolve(__dirname, '..', '.env.local') })
const prisma = new PrismaClient()
const OLD = 'Kaustubh Duse'
;(async ()=>{
  const wf = await prisma.workflow.findMany({ where: { OR: [ { name: { contains: OLD, mode: 'insensitive' } }, { description: { contains: OLD, mode: 'insensitive' } } ] } })
  const folders = await prisma.folder.findMany({ where: { name: { contains: OLD, mode: 'insensitive' } } })
  console.log('workflows matching:', wf.length)
  console.log('folders matching:', folders.length)
  if (wf.length) console.log(wf.map(w=>({id:w.id,name:w.name,description:w.description})))
  if (folders.length) console.log(folders.map(f=>({id:f.id,name:f.name})))
  await prisma.$disconnect()
})().catch(e=>{ console.error(e); process.exit(1) })
