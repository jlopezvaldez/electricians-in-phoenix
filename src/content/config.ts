import { z, defineCollection, reference } from 'astro:content'

const blog = defineCollection({ 
    type: 'content',
    schema: z.object({
        title: z.string(),
        description: z.string().optional(),
        /** Direct answer shown under the H1. */
        summary: z.string().optional(),
        date: z.date(),
        /** Last substantial rewrite, when later than `date`. */
        dateModified: z.date().optional(),
        image: z.object({
            src: z.string(),
            alt: z.string(),
        }),
        /** Slugs shown in the "Related guides" block. */
        related: z.array(reference('blog')).optional(),
        /** Shown under the article and mirrored into FAQPage JSON-LD. Plain text. */
        faqs: z.array(z.object({ q: z.string(), a: z.string() })).optional(),
    })
})

export const collections = {
    blog,
}

