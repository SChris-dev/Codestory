import type { ReactNode } from 'react';
import styles from './SpatialIdePane.module.css';

const KEYWORDS = new Set([
  'for',
  'in',
  'if',
  'else',
  'return',
  'const',
  'let',
  'int',
  'def',
  'while',
  'of',
]);

const FUNCS = new Set([
  'print',
  'console',
  'log',
  'printf',
  'max',
  'min',
  'len',
  'dot',
  'range',
  'push',
  'drawLine',
  'paint',
  'inside_triangle',
  'lock_face',
  'edge_shine',
  'render',
  'show',
]);

function findCommentStart(line: string): number {
  let inString = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"' && line[i - 1] !== '\\') {
      inString = !inString;
      continue;
    }
    if (!inString) {
      if (ch === '#') return i;
      if (ch === '/' && line[i + 1] === '/') return i;
    }
  }
  return -1;
}

export function renderCodeTokens(line: string): ReactNode {
  const commentIdx = findCommentStart(line);
  const codePart = commentIdx >= 0 ? line.slice(0, commentIdx) : line;
  const commentPart = commentIdx >= 0 ? line.slice(commentIdx) : '';

  const tokens = codePart.split(
    /("[^"]*"|\b[A-Za-z_][A-Za-z0-9_]*\b|\b\d+(?:\.\d+)?\b)/g,
  );

  return (
    <>
      {tokens.map((tok, i) => {
        if (!tok) return null;
        if (tok.startsWith('"') && tok.endsWith('"')) {
          return (
            <span key={i} className={styles.synString}>
              {tok}
            </span>
          );
        }
        if (KEYWORDS.has(tok)) {
          return (
            <span key={i} className={styles.synKeyword}>
              {tok}
            </span>
          );
        }
        if (FUNCS.has(tok)) {
          return (
            <span key={i} className={styles.synFn}>
              {tok}
            </span>
          );
        }
        if (/^\d+(?:\.\d+)?$/.test(tok)) {
          return (
            <span key={i} className={styles.synNumber}>
              {tok}
            </span>
          );
        }
        return <span key={i}>{tok}</span>;
      })}
      {commentPart && <span className={styles.synComment}>{commentPart}</span>}
    </>
  );
}
