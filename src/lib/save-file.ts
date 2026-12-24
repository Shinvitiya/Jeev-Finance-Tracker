/**
 * Hands the person a file made in the browser. An installed iPhone app has no downloads, so where files can be shared this opens
 * the share sheet (with "Save to Files"); elsewhere it downloads. Resolves to false when the person closes the share sheet.
 */
export async function saveFile(name: string, type: string, content: string | Uint8Array): Promise<boolean> {
  const file = new File([content as BlobPart], name, { type });
  // Only on touch devices: a computer's share menu is a worse place to look for a file than its Downloads folder.
  if (navigator.maxTouchPoints > 0 && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return true;
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') return false;
      // Sharing refused, for example because the tap was too long ago. Fall back to a download.
    }
  }
  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  // Not straight away: Safari starts reading the file after the click returns.
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
  return true;
}
