import type { GeneratedFile } from "@nicore/data";

/** Base64 → bytes. `atob` entrega una cadena binaria, un char por byte. */
const decodeBase64 = (contentBase64: string): Uint8Array<ArrayBuffer> => {
  const binary: string = atob(contentBase64);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return bytes;
};

/**
 * Descarga en el navegador un archivo que la API entrega en base64.
 *
 * Blob → `createObjectURL` → `<a download>` → `revokeObjectURL`. El enlace se
 * quita del DOM y la URL se libera al terminar, para no dejar el archivo
 * retenido en memoria.
 */
export const downloadBase64File = (file: GeneratedFile): void => {
  const blob = new Blob([decodeBase64(file.contentBase64)], {
    type: file.mimeType,
  });
  const url: string = URL.createObjectURL(blob);

  const link: HTMLAnchorElement = document.createElement("a");
  link.href = url;
  link.download = file.fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();

  // Algunos navegadores arrancan la descarga de forma asíncrona.
  window.setTimeout(() => URL.revokeObjectURL(url), 0);
};
