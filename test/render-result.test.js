import test from 'node:test'
import assert from 'node:assert/strict'

import {
  escapeHtml,
  renderReaderPaneMarkup,
  renderResultMarkup,
  renderSectionListMarkup
} from '../src/renderer/render-result.js'

test('escapeHtml encodes HTML-sensitive characters', () => {
  assert.equal(escapeHtml(`<&>"'`), '&lt;&amp;&gt;&quot;&#39;')
})

test('renderSectionListMarkup escapes chapter content before insertion', () => {
  const markup = renderSectionListMarkup({
    sections: [
      {
        id: 'intro-1',
        title: '<img src=x onerror=alert(1)>',
        preview: 'A <b>preview</b> with tags.',
        wordCount: 42
      }
    ]
  }, {
    activeSectionId: 'intro-1',
    selectedSectionIds: ['intro-1'],
    notesById: { 'intro-1': 'note <b>unsafe</b>' }
  })

  assert.equal(markup.includes('<img src=x onerror=alert(1)>'), false)
  assert.equal(markup.includes('data-open-section="intro-1"'), true)
  assert.equal(markup.includes('data-read-section="intro-1"'), true)
  assert.equal(markup.includes('checked'), true)
  assert.equal(markup.includes('A &lt;b&gt;preview&lt;/b&gt; with tags.'), true)
  assert.equal(markup.includes('note &lt;b&gt;unsafe&lt;/b&gt;'), true)
})

test('renderReaderPaneMarkup escapes active reader content before insertion', () => {
  const markup = renderReaderPaneMarkup({
    documentTitle: '<script>alert("doc")</script>',
    extraction: { strategy: 'pdf-text-with-heading-split' },
    section: {
      id: 'intro-1',
      title: '<img src=x onerror=alert(1)>',
      text: 'A <b>body</b> with tags.',
      wordCount: 42
    },
    note: 'note <b>unsafe</b>'
  })

  assert.equal(markup.includes('<script>alert("doc")</script>'), false)
  assert.equal(markup.includes('<img src=x onerror=alert(1)>'), false)
  assert.equal(markup.includes('A &lt;b&gt;body&lt;/b&gt; with tags.'), true)
  assert.equal(markup.includes('note &lt;b&gt;unsafe&lt;/b&gt;'), true)
})

test('renderResultMarkup escapes generated section content before insertion', () => {
  const markup = renderResultMarkup({
    modeUsed: 'openai-study-buddy',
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
        id: 'intro-1',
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
  assert.equal(markup.includes('data-read-generated="intro-1"'), true)
  assert.equal(markup.includes('A &lt;b&gt;note&lt;/b&gt; with tags.'), true)
  assert.equal(markup.includes('A &lt;b&gt;summary&lt;/b&gt; with tags.'), true)
  assert.equal(markup.includes('A &quot;quoted&quot; sci-fi scene &amp; cliffhanger.'), true)
})
