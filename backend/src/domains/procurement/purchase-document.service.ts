import { BadRequestException, Injectable } from '@nestjs/common';
import { execFile } from 'child_process';
import { promisify } from 'util';
import { promises as fs } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';

const execFileAsync = promisify(execFile);
type ExtractedLine = { description: string; sku: string | null; quantity: number; unitCost: number | null; brand: string | null; category: string | null };

@Injectable()
export class PurchaseDocumentService {
  async extract(file?: Express.Multer.File) {
    if (!file?.buffer?.length) throw new BadRequestException('Seleccioná una factura o remito.');
    const signatures: Record<string, boolean> = {
      'application/pdf': file.buffer.subarray(0, 5).toString() === '%PDF-',
      'image/jpeg': file.buffer[0] === 0xff && file.buffer[1] === 0xd8,
      'image/png': file.buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])),
      'image/webp': file.buffer.subarray(0, 4).toString() === 'RIFF' && file.buffer.subarray(8, 12).toString() === 'WEBP',
    };
    if (!signatures[file.mimetype]) throw new BadRequestException('Formato inválido. Usá PDF, JPG, PNG o WebP.');
    const text = await this.readLocalOcr(file);
    return this.extractLinesFromText(text);
  }

  private async readLocalOcr(file: Express.Multer.File): Promise<string> {
    const dir = await fs.mkdtemp(join(tmpdir(), 'vestix-ocr-'));
    try {
      let images: string[];
      if (file.mimetype === 'application/pdf') {
        const source = join(dir, 'document.pdf');
        await fs.writeFile(source, file.buffer);
        const { stdout } = await execFileAsync('pdfinfo', [source], { timeout: 15000 });
        const pages = Number(stdout.match(/^Pages:\s*(\d+)/m)?.[1]);
        if (!Number.isInteger(pages) || pages < 1) throw new BadRequestException('El PDF no tiene páginas legibles.');
        if (pages > 20) throw new BadRequestException('Para OCR local se admiten hasta 20 páginas por comprobante.');
        const prefix = join(dir, 'page');
        await execFileAsync('pdftoppm', ['-f', '1', '-l', String(pages), '-r', '240', '-png', source, prefix], { timeout: 90000 });
        images = (await fs.readdir(dir)).filter(name => /^page-\d+\.png$/.test(name)).sort((a, b) => Number(a.match(/\d+/)?.[0]) - Number(b.match(/\d+/)?.[0])).map(name => join(dir, name));
      } else {
        const extension = ({ 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' } as Record<string, string>)[file.mimetype];
        const image = join(dir, `document.${extension}`);
        await fs.writeFile(image, file.buffer);
        images = [image];
      }
      if (!images.length) throw new BadRequestException('No se pudieron preparar las páginas para OCR.');
      const pagesText = await Promise.all(images.map(async image => {
        const { stdout } = await execFileAsync('tesseract', [image, 'stdout', '-l', 'spa+eng', '--psm', '6', 'preserve_interword_spaces=1'], { timeout: 45000, maxBuffer: 4 * 1024 * 1024 });
        return stdout;
      }));
      const text = pagesText.join('\n').trim();
      if (text.length < 20) throw new BadRequestException('El OCR no pudo leer texto. Probá con una imagen más nítida y derecha.');
      return text.slice(0, 100000);
    } catch (error) {
      if (error instanceof BadRequestException) throw error;
      throw new BadRequestException('No se pudo ejecutar el OCR local. Verificá el archivo o intentá con una imagen más clara.');
    } finally { await fs.rm(dir, { recursive: true, force: true }); }
  }

  private extractLinesFromText(text: string) {
    const ignored = /\b(subtotal|total|iva|impuesto|percepci[oó]n|retenci[oó]n|descuento|bonificaci[oó]n|flete|saldo|CAE|CUIT|domicilio|condici[oó]n|vencimiento|factura|remito|original|duplicado)\b/i;
    const lines = text.split(/\r?\n/).map(row => row.replace(/\s+/g, ' ').trim()).filter(row => row.length >= 6 && row.length <= 300 && !ignored.test(row));
    const candidates: ExtractedLine[] = [];
    for (const row of lines) {
      // Parse only numeric columns at the end of a row. Product names and SKUs
      // often contain digits (e.g. jean 501), so the first number is unsafe.
      const trailing = row.match(/(?:\s+|\$\s*)\d[\d.,]*(?:\s+\d[\d.,]*){0,3}\s*$/);
      if (!trailing || trailing.index === undefined) continue;
      const numericColumns = [...trailing[0].matchAll(/\d[\d.,]*/g)].map(match => match[0]);
      const description = row.slice(0, trailing.index).replace(/[\s\-.*]+$/g, '').trim();
      if (description.length < 3 || !/[a-záéíóúñ]{2}/i.test(description)) continue;
      const parseAmount = (value: string) => {
        const clean = value.replace(/\s/g, '');
        const normalized = clean.includes(',') ? clean.replace(/\./g, '').replace(',', '.') : clean.replace(/\.(?=\d{3}(?:\D|$))/g, '');
        const result = Number(normalized);
        return Number.isFinite(result) ? result : null;
      };
      const values = numericColumns.map(parseAmount).filter((value): value is number => value !== null && value >= 0);
      if (!values.length) continue;
      // Common invoice columns: description / qty / unit price / line total.
      // With only one numeric column, don't assume it is the unit price: it may
      // be a SKU. The user can still inspect OCR text and correct each field.
      const quantity = values.length >= 3 && values[0] > 0 && values[0] <= 100000 ? values[0] : 1;
      const unitCost = values.length >= 2
        ? (values.length >= 3 && values[2] > 0 && Math.abs(values[1] * quantity - values[2]) / values[2] < 0.08 ? values[1] : values[values.length - 1])
        : null;
      candidates.push({ description: description.slice(0, 300), sku: null, quantity, unitCost, brand: null, category: null });
    }
    const unique = candidates.filter((line, index) => candidates.findIndex(other => other.description.toLowerCase() === line.description.toLowerCase()) === index).slice(0, 150);
    if (!unique.length) throw new BadRequestException(`El OCR leyó el documento, pero no detectó renglones de productos. Texto reconocido: ${text.slice(0, 1200)}`);
    return { documentType: /remito/i.test(text) ? 'remito' : /factura/i.test(text) ? 'factura' : 'otro', supplier: null, documentNumber: null, lines: unique, ocrText: text.slice(0, 6000) };
  }

}
