import pdfParse from 'pdf-parse';
import mammoth from 'mammoth';
import { logger } from '../../utils/logger';

export async function parseResume(buffer: Buffer, filetype: string): Promise<string> {
  try {
    if (filetype === 'pdf') {
      const data = await pdfParse(buffer);
      return data.text;
    } else if (filetype === 'docx' || filetype === 'doc') {
      const result = await mammoth.extractRawText({ buffer });
      return result.value;
    } else if (filetype === 'txt') {
      return buffer.toString('utf-8');
    } else {
      throw new Error(`Unsupported file type: ${filetype}`);
    }
  } catch (error) {
    console.error('RAW PARSE ERROR:', error);
    logger.error({ error, filetype }, 'Failed to parse resume');
    throw error;
  }
}
