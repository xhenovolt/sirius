"use client";

export async function exportCardsToWord(cardElements, fileName, widthMm, heightMm) {
  if (!cardElements.length) {
    throw new Error("Select at least one card to export.");
  }

  const [{ toPng }, docx] = await Promise.all([
    import("html-to-image"),
    import("docx"),
  ]);
  const { Document, ImageRun, Packer, Paragraph } = docx;
  const children = [];
  const imageWidth = (widthMm / 25.4) * 96;
  const imageHeight = (heightMm / 25.4) * 96;

  for (const [index, element] of cardElements.entries()) {
    const dataUrl = await toPng(element, {
      backgroundColor: "#ffffff",
      cacheBust: true,
      pixelRatio: 2,
      filter: (node) => !node.classList?.contains("card-select-toggle"),
    });
    const imageBytes = new Uint8Array(await (await fetch(dataUrl)).arrayBuffer());
    children.push(new Paragraph({
      pageBreakBefore: index > 0,
      spacing: { before: 0, after: 0, line: 1 },
      children: [new ImageRun({
        data: imageBytes,
        type: "png",
        transformation: { width: imageWidth, height: imageHeight },
      })],
    }));
  }

  const document = new Document({
    sections: [{
      properties: {
        page: {
          size: {
            width: Math.round(widthMm * 56.6929),
            height: Math.round(heightMm * 56.6929),
          },
          margin: { top: 0, right: 0, bottom: 0, left: 0 },
        },
      },
      children,
    }],
  });
  const blob = await Packer.toBlob(document);
  const url = URL.createObjectURL(blob);
  const link = window.document.createElement("a");
  link.href = url;
  link.download = fileName;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
