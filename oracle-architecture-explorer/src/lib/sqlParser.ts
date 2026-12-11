/**
 * A deliberately simple SQL classifier for the SQL Playground.
 * It does not fully parse SQL: it finds the statement type and does a few
 * friendly sanity checks, then maps the statement to a scenario.
 */

export type ParseResult =
  | { kind: 'empty' }
  | { kind: 'ok'; scenarioId: string; statementType: string; sql: string; tip?: string }
  | { kind: 'unsupported'; statementType?: string; message: string }

/** Example statements shown as clickable chips. */
export const PLAYGROUND_EXAMPLES = [
  "SELECT ename, sal FROM emp WHERE empno = 7839;",
  "INSERT INTO emp (empno, ename, sal) VALUES (8001, 'ASHA', 3000);",
  "UPDATE emp SET sal = sal * 1.1 WHERE empno = 7839;",
  "DELETE FROM emp WHERE empno = 7839;",
  'COMMIT;',
]

function normalise(input: string): string {
  return input
    .replace(/--[^\n]*/g, ' ') // line comments
    .replace(/\/\*[\s\S]*?\*\//g, ' ') // block comments (hints too)
    .replace(/'(?:[^']|'')*'/g, "'x'") // string literals can't confuse keyword checks
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/[;/]\s*$/, '')
    .trim()
}

const DDL = ['CREATE', 'ALTER', 'DROP', 'TRUNCATE', 'RENAME', 'COMMENT', 'GRANT', 'REVOKE', 'ANALYZE', 'PURGE', 'FLASHBACK']

export function classifySql(input: string): ParseResult {
  const raw = input.trim()
  const sql = normalise(input)
  if (!sql) return { kind: 'empty' }
  const upper = sql.toUpperCase()
  const first = upper.split(/[\s(]/)[0]

  // Several statements at once?
  if (/;\s*\S/.test(input.replace(/'(?:[^']|'')*'/g, "'x'").trim().replace(/;\s*$/, ''))) {
    return { kind: 'unsupported', message: 'Please type one statement at a time. The playground animates a single statement.' }
  }

  switch (first) {
    case 'SELECT':
    case 'WITH': {
      if (first === 'SELECT' && !/\bFROM\b/.test(upper)) {
        return {
          kind: 'unsupported',
          statementType: 'SELECT',
          message:
            'Oracle needs a FROM clause in every SELECT (this would fail the syntax check with ORA-00923). For expressions, select from the DUAL table, e.g. SELECT sysdate FROM dual;',
        }
      }
      return { kind: 'ok', scenarioId: 'select-query', statementType: 'SELECT', sql: raw }
    }
    case 'INSERT':
      if (!/^INSERT\s+(\/\*.*?\*\/\s*)?(INTO|ALL|FIRST)\b/.test(upper)) {
        return { kind: 'unsupported', statementType: 'INSERT', message: 'An INSERT needs INTO, e.g. INSERT INTO emp (empno, ename) VALUES (8001, \'ASHA\');' }
      }
      return { kind: 'ok', scenarioId: 'insert-dml', statementType: 'INSERT', sql: raw }
    case 'UPDATE':
      if (!/\bSET\b/.test(upper)) {
        return { kind: 'unsupported', statementType: 'UPDATE', message: 'An UPDATE needs a SET clause, e.g. UPDATE emp SET sal = 6000 WHERE empno = 7839;' }
      }
      return {
        kind: 'ok',
        scenarioId: 'update-dml',
        statementType: 'UPDATE',
        sql: raw,
        tip: /\bWHERE\b/.test(upper) ? undefined : 'No WHERE clause: this would update EVERY row in the table!',
      }
    case 'DELETE':
      return {
        kind: 'ok',
        scenarioId: 'delete-dml',
        statementType: 'DELETE',
        sql: raw,
        tip: /\bWHERE\b/.test(upper) ? undefined : 'No WHERE clause: this would delete EVERY row (TRUNCATE is faster for that, but cannot be rolled back).',
      }
    case 'COMMIT':
      return { kind: 'ok', scenarioId: 'commit', statementType: 'COMMIT', sql: raw }
    case 'ROLLBACK':
      return {
        kind: 'unsupported',
        statementType: 'ROLLBACK',
        message:
          'ROLLBACK has no animation of its own yet. It uses the undo records to reverse the changes: you can see that in the "SMON roll back" step of the Instance crash & recovery scenario.',
      }
    case 'MERGE':
      return { kind: 'unsupported', statementType: 'MERGE', message: 'MERGE is not animated yet. It works like an UPDATE for matching rows and an INSERT for the others: try those two instead.' }
    case 'STARTUP':
      return { kind: 'ok', scenarioId: 'startup', statementType: 'STARTUP', sql: raw }
    case 'SHUTDOWN':
      if (/\bABORT\b/.test(upper)) return { kind: 'ok', scenarioId: 'crash-recovery', statementType: 'SHUTDOWN ABORT', sql: raw }
      return { kind: 'unsupported', statementType: 'SHUTDOWN', message: 'Only SHUTDOWN ABORT is animated (it plays the crash & recovery scenario). Try STARTUP to see the startup stages.' }
    case 'CONNECT':
    case 'CONN':
    case 'SQLPLUS':
      return { kind: 'ok', scenarioId: 'connect', statementType: 'CONNECT', sql: raw }
  }

  if (first === 'ALTER' && /^ALTER SYSTEM CHECKPOINT\b/.test(upper)) {
    return { kind: 'ok', scenarioId: 'checkpoint', statementType: 'CHECKPOINT', sql: raw }
  }
  if (first === 'ALTER' && /^ALTER SYSTEM (SWITCH LOGFILE|ARCHIVE LOG CURRENT)\b/.test(upper)) {
    return { kind: 'ok', scenarioId: 'log-switch', statementType: 'LOG SWITCH', sql: raw }
  }
  if (DDL.includes(first)) {
    return {
      kind: 'unsupported',
      statementType: first,
      message: `${first} is a DDL statement. DDL changes the data dictionary and does an implicit COMMIT before and after it runs. It is not animated yet: try SELECT, INSERT, UPDATE, DELETE or COMMIT.`,
    }
  }
  if (first === 'BEGIN' || first === 'DECLARE') {
    return { kind: 'unsupported', statementType: 'PL/SQL', message: 'PL/SQL blocks are not animated yet. Each SQL statement inside a block follows the same path as the ones you can try here.' }
  }
  return {
    kind: 'unsupported',
    message: `"${first}" isn't something the playground understands yet. Try SELECT, INSERT, UPDATE, DELETE or COMMIT (also STARTUP, SHUTDOWN ABORT, ALTER SYSTEM CHECKPOINT and ALTER SYSTEM SWITCH LOGFILE).`,
  }
}
