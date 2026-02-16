const sharedComponents: Record<string, string> = {
  triadTaskChecklist: `
    <ol>
      <li>The highest roughness you can achieve.</li>
      <li>The lowest roughness you can achieve.</li>
      <li>The highest periodicity you can achieve.</li>
      <li>The lowest periodicity you can achieve.</li>
    </ol>
  `,
  triadConstraint: `
    <p class="callout">
      You can choose whatever notes you want, with the following constraint: the interval between
      the lowest and the highest note in the chord can be no more than <strong>2 octaves</strong>
      (i.e. 24 semitones).
    </p>
  `
};

function renderInlineNote(anchor: string, content: string): string {
  const anchorText = anchor.trim() || "1";
  const noteContent = content.trim();
  if (!noteContent) {
    return "";
  }

  return `<span class="inline-note-tooltip"><sup><span class="inline-note-tooltip-anchor" tabindex="0" aria-label="More information">${anchorText}</span></sup><span class="inline-note-tooltip-content">${noteContent}</span></span>`;
}

export function renderSharedComponents(contentHtml: string): string {
  return contentHtml
    .replace(/\{\{component:([A-Za-z0-9_]+)\}\}/g, (_match, componentName) => {
      return sharedComponents[componentName] ?? "";
    })
    .replace(/\{\{inlineNote:([^|}]*)\|([^}]*)\}\}/g, (_match, anchor, content) => {
      return renderInlineNote(anchor, content);
    });
}
