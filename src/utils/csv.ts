/** CSV — 받은 값 그대로, UTF-8 BOM(Excel 한글), CRLF. null 은 빈 칸 (패턴 · 샘플 앱과 같은 방식) */

export type CsvCell = string | number | null | undefined;

const BOM = "﻿";

/** 스프레드시트 수식으로 읽히는 첫 글자 — 문자열 칸만 ' 를 앞에 붙인다 */
const FORMULA_START = /^[=+\-@\t\r]/;

function escapeCell(value: CsvCell): string {
  let text = value == null ? "" : String(value);
  if (typeof value === "string" && FORMULA_START.test(text)) text = `'${text}`;
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function toCsv(header: string[], rows: CsvCell[][]): string {
  const lines = [header, ...rows].map((r) => r.map(escapeCell).join(","));
  return `${BOM}${lines.join("\r\n")}\r\n`;
}

export function downloadBlob(fileName: string, blob: Blob): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}

export function downloadCsv(fileName: string, text: string): void {
  downloadBlob(fileName, new Blob([text], { type: "text/csv;charset=utf-8" }));
}

/** 서버가 준 CSV 에 BOM 이 없으면 붙인다 (Excel 에서 한글이 깨지지 않게) */
export async function withBom(blob: Blob): Promise<Blob> {
  const part = blob.slice(0, 3);
  const buf: ArrayBuffer =
    typeof part.arrayBuffer === "function"
      ? await part.arrayBuffer()
      : await new Promise((resolve, reject) => {
          const r = new FileReader();
          r.onload = () => resolve(r.result as ArrayBuffer);
          r.onerror = () => reject(r.error);
          r.readAsArrayBuffer(part);
        });
  const head = new Uint8Array(buf);
  if (head[0] === 0xef && head[1] === 0xbb && head[2] === 0xbf) return blob;
  return new Blob([BOM, blob], { type: "text/csv;charset=utf-8" });
}
