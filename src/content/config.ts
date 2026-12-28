import { z, defineCollection } from 'astro:content'

const blog = defineCollection({ 
    type: 'content',
    schema: z.object({
        title: z.string(),
        description: z.string().optional(),
        /** Direct answer shown under the H1. */
        summary: z.string().optional(),
        date: z.date(),
        image: z.object({
            src: z.string(),
            alt: z.string(),
        })
    })
})

export const collections = {
    blog,
}

