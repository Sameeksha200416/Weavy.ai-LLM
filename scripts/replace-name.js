const { PrismaClient } = require('@prisma/client')
const fs = require('fs')
const path = require('path')

// Load .env.local so DATABASE_URL is available when running this script
require('dotenv').config({ path: path.resolve(__dirname, '..', '.env.local') })

const prisma = new PrismaClient()

const OLD = 'Kaustubh Duse'
const NEW = 'Sameeksha'

function replaceInString(s) {
  if (!s || typeof s !== 'string') return s
  return s.split(OLD).join(NEW)
}

async function main() {
  const outDir = path.join(__dirname, 'backups')
  if (!fs.existsSync(outDir)) fs.mkdirSync(outDir, { recursive: true })

  // Workflows
  const workflows = await prisma.workflow.findMany({ include: { nodes: true } })
  const affectedWorkflows = workflows.filter(w => (w.name && w.name.includes(OLD)) || (w.description && w.description.includes(OLD)) || (w.nodes || []).some(n => JSON.stringify(n.data).includes(OLD)))
  if (affectedWorkflows.length) {
    fs.writeFileSync(path.join(outDir, `workflows-backup-${Date.now()}.json`), JSON.stringify(affectedWorkflows, null, 2))
  }

  for (const w of affectedWorkflows) {
    const newName = w.name ? replaceInString(w.name) : w.name
    const newDesc = w.description ? replaceInString(w.description) : w.description
    await prisma.workflow.update({ where: { id: w.id }, data: { name: newName, description: newDesc } })

    // Update nodes for this workflow
    for (const node of w.nodes || []) {
      const dataStr = JSON.stringify(node.data)
      if (dataStr.includes(OLD)) {
        try {
          const newDataStr = dataStr.split(OLD).join(NEW)
          const newData = JSON.parse(newDataStr)
          await prisma.node.update({ where: { id: node.id }, data: { data: newData } })
        } catch (e) {
          console.error('Failed to update node data for', node.id, e.message)
        }
      }
    }
  }

  // Folders
  const folders = await prisma.folder.findMany()
  const affectedFolders = folders.filter(f => f.name && f.name.includes(OLD))
  if (affectedFolders.length) {
    fs.writeFileSync(path.join(outDir, `folders-backup-${Date.now()}.json`), JSON.stringify(affectedFolders, null, 2))
  }
  for (const f of affectedFolders) {
    const newName = replaceInString(f.name)
    await prisma.folder.update({ where: { id: f.id }, data: { name: newName } })
  }

  console.log(`Done. Workflows updated: ${affectedWorkflows.length}, folders updated: ${affectedFolders.length}`)
}

main()
  .catch(e => {
    console.error(e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
