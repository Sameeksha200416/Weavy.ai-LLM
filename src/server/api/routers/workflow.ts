import { z } from 'zod'
import { createTRPCRouter, protectedProcedure } from '@/server/api/trpc'

export const workflowRouter = createTRPCRouter({
  create: protectedProcedure
    .input(
      z.object({
        name: z.string(),
        description: z.string().optional(),
        folderId: z.string().optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const workflow = await ctx.db.workflow.create({
        data: {
          name: input.name,
          description: input.description,
          userId: ctx.userId,
          folderId: input.folderId,
        },
      })
      return workflow
    }),

  get: protectedProcedure
    .input(z.object({ id: z.string() }))
    .query(async ({ ctx, input }) => {
      const workflow = await ctx.db.workflow.findUnique({
        where: { id: input.id },
        include: {
          nodes: true,
          edges: true,
        },
      })

      if (!workflow || (workflow.userId !== ctx.userId && workflow.userId !== 'sample_user')) {
        throw new Error('Workflow not found')
      }

      return workflow
    }),

  list: protectedProcedure.query(async ({ ctx }) => {
    return ctx.db.workflow.findMany({
      where: {
        OR: [
          { userId: ctx.userId },
          { userId: 'sample_user' }
        ]
      },
      orderBy: { updatedAt: 'desc' },
      include: {
        nodes: true,
        edges: true,
      },
    })
  }),

  update: protectedProcedure
    .input(
      z.object({
        id: z.string(),
        name: z.string().optional(),
        description: z.string().optional(),
        nodes: z.array(z.any()).optional(),
        edges: z.array(z.any()).optional(),
        viewport: z.any().optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const { id, ...data } = input

      // Verify ownership
      const workflow = await ctx.db.workflow.findUnique({
        where: { id },
      })

      if (!workflow || workflow.userId !== ctx.userId) {
        throw new Error('Workflow not found')
      }

      // Delete existing nodes and edges
      if (data.nodes || data.edges) {
        await ctx.db.node.deleteMany({ where: { workflowId: id } })
        await ctx.db.edge.deleteMany({ where: { workflowId: id } })
      }

      // Update workflow
      const updated = await ctx.db.workflow.update({
        where: { id },
        data: {
          ...(data.name && { name: data.name }),
          ...(data.description !== undefined && { description: data.description }),
          ...(data.viewport && { viewport: data.viewport }),
        },
      })

      // Create new nodes
      if (data.nodes) {
        const sanitizeData = (d: any) => {
          try {
            const copy = JSON.parse(JSON.stringify(d))
            const MAX_STR = 100000 // 100KB per string field
            const walk = (obj: any) => {
              if (!obj || typeof obj !== 'object') return
              for (const k of Object.keys(obj)) {
                const v = obj[k]
                if (typeof v === 'string') {
                  if (v.length > MAX_STR) obj[k] = v.slice(0, MAX_STR) + '... [TRUNCATED]'
                } else if (typeof v === 'object') {
                  walk(v)
                }
              }
            }
            walk(copy)
            return copy
          } catch (e) {
            return null
          }
        }

        // Diagnostic: check for very large string fields before inserting
        const maxStringInfo = (d: any) => {
          let maxLen = 0
          let keyPath = ''
          const walk = (obj: any, path = '') => {
            if (!obj || typeof obj !== 'object') return
            for (const k of Object.keys(obj)) {
              const v = obj[k]
              const p = path ? `${path}.${k}` : k
              if (typeof v === 'string') {
                if (v.length > maxLen) {
                  maxLen = v.length
                  keyPath = p
                }
              } else if (typeof v === 'object') {
                walk(v, p)
              }
            }
          }
          walk(d)
          return { maxLen, keyPath }
        }

        for (const node of data.nodes) {
          const info = maxStringInfo(node.data)
          if (info.maxLen > 1000000) {
            // log only metadata to avoid huge output
            console.warn(`[workflow.update] node ${node.id} has very large string at ${info.keyPath} (${info.maxLen} chars)`)
          }
        }

        const sanitized = data.nodes.map((node: any) => ({
          id: node.id,
          workflowId: id,
          type: node.type,
          position: node.position,
          data: sanitizeData(node.data),
        }))

        await ctx.db.node.createMany({ data: sanitized })
      }

      // Create new edges
      if (data.edges) {
        await ctx.db.edge.createMany({
          data: data.edges.map((edge: any) => ({
            id: edge.id,
            workflowId: id,
            source: edge.source,
            target: edge.target,
            sourceHandle: edge.sourceHandle,
            targetHandle: edge.targetHandle,
            type: edge.type,
          })),
        })
      }

      return updated
    }),

  duplicate: protectedProcedure
    .input(z.object({ id: z.string() }))
    .mutation(async ({ ctx, input }) => {
      const existing = await ctx.db.workflow.findUnique({
        where: { id: input.id },
        include: {
          nodes: true,
          edges: true,
        },
      })

      if (!existing || existing.userId !== ctx.userId) {
        throw new Error('Workflow not found')
      }

      const sanitizeData = (d: any) => {
        try {
          const copy = JSON.parse(JSON.stringify(d))
          const MAX_STR = 100000
          const walk = (obj: any) => {
            if (!obj || typeof obj !== 'object') return
            for (const k of Object.keys(obj)) {
              const v = obj[k]
              if (typeof v === 'string') {
                if (v.length > MAX_STR) obj[k] = v.slice(0, MAX_STR) + '... [TRUNCATED]'
              } else if (typeof v === 'object') {
                walk(v)
              }
            }
          }
          walk(copy)
          return copy
        } catch (e) {
          return null
        }
      }

      const newWorkflow = await ctx.db.workflow.create({
        data: {
          name: `${existing.name} (Copy)`,
          description: existing.description,
          userId: ctx.userId,
          folderId: existing.folderId,
          viewport: existing.viewport || undefined,
          nodes: {
            create: existing.nodes.map((node) => ({
              type: node.type,
              position: node.position as any,
              data: sanitizeData(node.data) as any,
            })),
          },
          edges: {
            create: existing.edges.map((edge) => ({
              source: edge.source,
              target: edge.target,
              sourceHandle: edge.sourceHandle,
              targetHandle: edge.targetHandle,
              type: edge.type,
            })),
          },
        },
      })

      return newWorkflow
    }),

  delete: protectedProcedure
    .input(z.object({ id: z.string() }))
    .mutation(async ({ ctx, input }) => {
      const workflow = await ctx.db.workflow.findUnique({
        where: { id: input.id },
      })

      if (!workflow || workflow.userId !== ctx.userId) {
        throw new Error('Workflow not found')
      }

      return ctx.db.workflow.delete({
        where: { id: input.id },
      })
    }),

  getHistory: protectedProcedure
    .input(z.object({ workflowId: z.string() }))
    .query(async ({ ctx, input }) => {
      const workflow = await ctx.db.workflow.findUnique({
        where: { id: input.workflowId },
      })

      if (!workflow || workflow.userId !== ctx.userId) {
        throw new Error('Workflow not found')
      }

      return ctx.db.workflowRun.findMany({
        where: { workflowId: input.workflowId },
        orderBy: { startedAt: 'desc' },
        include: {
          nodeRuns: true,
        },
      })
    }),
})
