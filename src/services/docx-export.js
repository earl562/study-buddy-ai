import { mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
import os from 'node:os'
import { Document, Packer, Paragraph, HeadingLevel, TextRun } from 'docx'

export async function exportDocx({
  title,
  source,
  sections
}) {
  const outDir = path.join(os.tmpdir(), 'study-forge-exports')
  await mkdir(outDir, { recursive: true })

  const doc = new Document({
    sections: [
      {
        children: [
          new Paragraph({
            text: title,
            heading: HeadingLevel.TITLE
          }),
          new Paragraph({
            children: [new TextRun({ text: `Source: ${source}`, italics: true })]
          }),
          ...sections.flatMap((section) => ([
            new Paragraph({
              text: section.title,
              heading: HeadingLevel.HEADING_1
            }),
            ...(section.listenerNotes
              ? [new Paragraph({
                  text: `Reader notes: ${section.listenerNotes}`
                })]
              : []),
            new Paragraph({
              text: `Summary: ${section.summary}`
            }),
            new Paragraph({
              text: `Sci-fi narration: ${section.narrative}`
            })
          ]))
        ]
      }
    ]
  })

  const buffer = await Packer.toBuffer(doc)
  const filePath = path.join(outDir, `${title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.docx`)
  await writeFile(filePath, buffer)
  return filePath
}
