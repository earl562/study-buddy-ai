import test from 'node:test'
import assert from 'node:assert/strict'

import { escapeHtml, renderInspectionMarkup, renderResultMarkup } from '../src/renderer/render-result.js'

test('escapeHtml encodes HTML-sensitive characters', () => {
  assert.equal(
    escapeHtml(`<&>"'`),
    '&lt;&amp;&gt;&quot;&#39;'
  )
})

test('renderInspectionMarkup escapes preview content before renderer insertion', () => {
  const markup = renderInspectionMarkup({
    inputKind: 'pdf',
    document: {
      title: '<script>alert("title")</script>',
      sectionCount: 1
    },
    extraction: {
      strategy: 'pdf-text-with-heading-split'
    },
    sections: [
      {
        id: 'intro-1',
        title: '<img src=x onerror=alert(1)>',
        preview: 'A <b>preview</b> with tags.',
        wordCount: 42
      }
    ]
  }, ['intro-1'], { 'intro-1': 'note <b>unsafe</b>' })

  assert.equal(markup.includes('<script>alert("title")</script>'), false)
  assert.equal(markup.includes('<img src=x onerror=alert(1)>'), false)
  assert.equal(markup.includes('&lt;script&gt;alert(&quot;title&quot;)&lt;/script&gt;'), true)
  assert.equal(markup.includes('data-section-id="intro-1"'), true)
  assert.equal(markup.includes('data-read-section="intro-1"'), true)
  assert.equal(markup.includes('checked'), true)
  assert.equal(markup.includes('A &lt;b&gt;preview&lt;/b&gt; with tags.'), true)
  assert.equal(markup.includes('note &lt;b&gt;unsafe&lt;/b&gt;'), true)
})

test('renderResultMarkup escapes generated section content before renderer insertion', () => {
  const markup = renderResultMarkup({
    modeUsed: 'local-template',
    document: {
      title: '<script>alert("title")</script>',
      sectionCount: 1,
      detectedSectionCount: 3
    },
    extraction: {
      strategy: 'pdf-text-with-heading-split'
    },
    outputs: {
      docxPath: '/tmp/<unsafe>.docx'
    },
    sections: [
      {
        title: '<img src=x onerror=alert(1)>',
        listenerNotes: 'A <b>note</b> with tags.',
        summary: 'A <b>summary</b> with tags.',
        narrative: 'A "quoted" sci-fi scene & cliffhanger.',
        wordCount: 42
      }
    ]
  })

  assert.equal(markup.includes('<script>alert("title")</script>'), false)
  assert.equal(markup.includes('<img src=x onerror=alert(1)>'), false)
  assert.equal(markup.includes('&lt;script&gt;alert(&quot;title&quot;)&lt;/script&gt;'), true)
  assert.equal(markup.includes('A &lt;b&gt;note&lt;/b&gt; with tags.'), true)
  assert.equal(markup.includes('A &lt;b&gt;summary&lt;/b&gt; with tags.'), true)
  assert.equal(markup.includes('A &quot;quoted&quot; sci-fi scene &amp; cliffhanger.'), true)
  assert.equal(markup.includes('Google Doc'), false)
})
