---
story: mb svelte
---

# mb svelte


## mb svelte

1. Recorded by nimon and exported from its history.
   ```
   go http://127.0.0.1:6163/_components/marblocks-svelte/MarBlockEditor/?story=default
   expect css=h1.mar-be-text 'text:Kessel Run field notes'
   expect page 'js:() => { const f = document.querySelector(`.mar-block-editor`); const hs = [...document.querySelectorAll(`h1.mar-be-text, h2.mar-be-text`)]; const a = hs.map((h) => parseFloat(getComputedStyle(h).fontSize)); f.style.fontSize = `${parseFloat(getComputedStyle(f).fontSize) * 2}px`; const b = hs.map((h) => parseFloat(getComputedStyle(h).fontSize)); f.style.fontSize = ``; return hs.length > 1 && a.every((size, i) => Math.abs(b[i] - 2 * size) < 0.5) }'
   expect page 'js:() => { const h = document.querySelector(`h1.mar-be-text`); const f = h.closest(`.mar-block-editor`); const r = document.createRange(); r.selectNodeContents(h); const g = parseFloat(getComputedStyle(f).getPropertyValue(`--mar-block-gutter`)); return g > 0 && Math.abs(r.getClientRects()[0].left - f.getBoundingClientRect().left - g - parseFloat(getComputedStyle(h).paddingLeft)) < 0.5 }'
   expect css=h1.mar-be-text attr:contenteditable=true
   expect css=[data-type=callout]
   expect css=table
   expect css=input.mar-task-check count=2
   click css=p.mar-be-text
   type ' Typed by nimon'
   expect css=p.mar-be-text 'contain-text:Typed by nimon'
   press Enter
   type 'A new block'
   expect page 'js:document.activeElement.textContent.startsWith(`A new block`)'
   click 'css=input.mar-task-check >> nth=1'
   expect page js:document.querySelectorAll(`input.mar-task-check:checked`).length===2
   click css=p.mar-be-text
   press Meta+z
   expect page js:document.querySelectorAll(`input.mar-task-check:checked`).length===1
   click css=.mar-heading-toggle
   expect page js:!document.querySelector(`p.mar-be-text`)
   go http://127.0.0.1:6163/_components/marblocks-svelte/MarBlockEditor/?story=read
   expect css=h1.mar-be-text 'text:Kessel Run field notes'
   expect page js:!document.querySelector(`[contenteditable=true]`)
   expect page 'js:() => { const h = document.querySelector(`h1.mar-be-text`); const f = h.closest(`.mar-block-editor`); const r = document.createRange(); r.selectNodeContents(h); const g = parseFloat(getComputedStyle(f).getPropertyValue(`--mar-block-gutter`)); return g > 0 && Math.abs(r.getClientRects()[0].left - f.getBoundingClientRect().left - g - parseFloat(getComputedStyle(h).paddingLeft)) < 0.5 }'
   go http://127.0.0.1:6163/_components/marblocks-svelte/MarBlockReader/?story=default
   expect css=.mar-block-reader
   expect css=h1 'text:Kessel Run field notes'
   expect page 'js:() => { const f = document.querySelector(`.mar-block-editor`); const hs = [...document.querySelectorAll(`h1.mar-be-text, h2.mar-be-text`)]; const a = hs.map((h) => parseFloat(getComputedStyle(h).fontSize)); f.style.fontSize = `${parseFloat(getComputedStyle(f).fontSize) * 2}px`; const b = hs.map((h) => parseFloat(getComputedStyle(h).fontSize)); f.style.fontSize = ``; return hs.length > 1 && a.every((size, i) => Math.abs(b[i] - 2 * size) < 0.5) }'
   expect page 'js:() => { const h = document.querySelector(`h1.mar-be-text`); const f = h.closest(`.mar-block-editor`); const r = document.createRange(); r.selectNodeContents(h); const g = parseFloat(getComputedStyle(f).getPropertyValue(`--mar-block-gutter`)); return g > 0 && Math.abs(r.getClientRects()[0].left - f.getBoundingClientRect().left - g - parseFloat(getComputedStyle(h).paddingLeft)) < 0.5 }'
   expect page js:!document.querySelector(`[contenteditable=true]`)
   expect css=table
   expect css=.mar-block-reader 'contain-text:Check the compressor'
   ```
