import type { CameraTarget, Scenario, ScenarioStep, SimulationOptions } from '../types'

/**
 * Scenarios are pure data. The animation engine reads a scenario and plays it,
 * so a new scenario can be added here without touching any engine code.
 */

// ─────────────────────────────── camera presets ───────────────────────────────
const CAM = {
  client: { position: [-1.5, 13, 15], lookAt: [-1.5, 8.5, 1] },
  serverClose: { position: [7.5, 11.5, 8.5], lookAt: [4.8, 9, 1] },
  dictCache: { position: [3, 11, 15], lookAt: [0, 5.8, -0.6] },
  libraryLookup: { position: [1, 11, 14], lookAt: [-2.5, 5.6, -1] },
  sharedPool: { position: [-2, 9, 10], lookAt: [-5, 3.8, -2.2] },
  hardParse: { position: [-1, 9.5, 11], lookAt: [-4, 4.5, -1.8] },
  bufferLookup: { position: [11, 10.5, 13], lookAt: [4, 5.5, -1] },
  diskRead: { position: [14, 2.5, 15], lookAt: [3.8, -1, -1] },
  bufferClose: { position: [8.5, 7.5, 7], lookAt: [4, 3.2, -2.2] },
  fetch: { position: [4, 13, 22], lookAt: [-0.5, 6, 0] },
  undo: { position: [14, 6, 20], lookAt: [2, 1.5, 1.5] },
  redoBuffer: { position: [2, 11, 17], lookAt: [-1, 6, 1] },
  lgwrFlush: { position: [2, 3, 16], lookAt: [-7, -0.5, 1] },
  commitReturn: { position: [6, 9, 22], lookAt: [-2, 5, 2] },
  dbwnIdle: { position: [13, 5, 15], lookAt: [3.8, 0, 0] },
  ckpt: { position: [0, 4, 13], lookAt: [-3.6, 0.4, 3.9] },
  ckptDbwn: { position: [2, 4, 14], lookAt: [0, 0.4, 3.9] },
  dbwnWrite: { position: [14, 4, 16], lookAt: [3.8, -0.5, 0.5] },
  ckptHeaders: { position: [4, 3, 17], lookAt: [0, -2.5, 1] },
  redoFiles: { position: [-1.5, 2.5, 12.5], lookAt: [-7.5, -3.5, -0.5] },
  archive: { position: [-1, 2, 14], lookAt: [-8, -3, 1.5] },
  overview: { position: [16, 11, 24], lookAt: [0, 1.5, 0] },
  connect: { position: [-4, 12.5, 12], lookAt: [-4, 8.8, 1] },
  spawn: { position: [1.5, 12.5, 13], lookAt: [2, 8.8, 0.5] },
  shared: { position: [3, 13.5, 15], lookAt: [0, 7, -1] },
  startupSpfile: { position: [16, 5, 21], lookAt: [3.5, -1, 0] },
  startupMount: { position: [7, 4, 20], lookAt: [-1, -1, 0] },
  startupOpen: { position: [9, 3, 20], lookAt: [-1, -2.5, 0] },
  recovery: { position: [6, 5, 19], lookAt: [-1, -0.5, 1] },
  rollback: { position: [9, 4, 18], lookAt: [1, -0.5, 1] },
} satisfies Record<string, CameraTarget>

// ───────────────────────────── component groups ─────────────────────────────
/** Everything that lives in the instance (lost in a crash, created at NOMOUNT). */
const INSTANCE_PARTS = [
  'sga', 'sharedPool', 'libraryCache', 'dictCache', 'bufferCache', 'redoBuffer', 'largePool', 'javaPool', 'streamsPool',
  'arcn', 'lgwr', 'ckpt', 'smon', 'pmon', 'dbwn', 'mmon', 'reco',
]
/** Files the instance opens at MOUNT (control files) and OPEN (the rest). */
const DB_FILES = ['controlFiles', 'dataFiles', 'undoTablespace', 'redo1', 'redo2', 'redo3']
const OPEN_FILES = DB_FILES.filter((f) => f !== 'controlFiles')

// ─────────────────────── shared parse + block-read steps ───────────────────────
interface ParseOptions {
  /** Statement keyword, e.g. SELECT or UPDATE. */
  verb: string
  /** Prefix for step ids so they stay unique per scenario. */
  prefix: string
  /** Which block the statement needs (defaults to the block holding EMPNO 7839). */
  blockNeed?: string
}

/** Parse and "get the block" steps, shared by every SQL statement scenario. */
function makeParseAndReadSteps({ verb, prefix, blockNeed }: ParseOptions): ScenarioStep[] {
  const isQuery = verb === 'SELECT'
  return [
    {
      id: `${prefix}-send-sql`,
      title: 'User process sends the SQL to its server process',
      explanation: `The user types the ${verb} statement in SQL*Plus. The user process does not touch the database itself: it sends the SQL text over Oracle Net to its dedicated server process, which will do all the work.`,
      notes: [
        'The listener was only needed earlier, when the session connected. It is not involved now.',
        'In dedicated server mode there is one server process per session.',
      ],
      whyItMatters:
        'When users report "the database is slow", the time can be on the network, in the client, or in the database. Knowing that only the server process works inside the database helps you split those apart (SQL*Net wait events vs. DB time).',
      highlight: ['userProcess', 'serverProcess'],
      packetPath: ['userProcess', 'serverProcess'],
      packetLabel: 'SQL text',
      packetColor: '#e9d8ff',
      cameraTarget: CAM.client,
    },
    {
      id: `${prefix}-syntax-check`,
      title: 'Parse 1: syntax check',
      explanation:
        'The server process checks that the statement is valid SQL: keywords spelled correctly, clauses in the right order, brackets balanced. No dictionary lookup is needed for this.',
      notes: ['Example failure: SELEC ename FROM emp → ORA-00900 / ORA-00923.', 'The private part of the cursor is set up in the PGA.'],
      whyItMatters: 'Syntax errors are caught before any data or shared memory is touched, so they are cheap. Most ORA-009xx errors you will see from developers come from this step.',
      highlight: ['serverProcess', 'pga'],
      packetPath: ['serverProcess', 'pga'],
      packetLabel: 'syntax ✓',
      cameraTarget: CAM.serverClose,
    },
    {
      id: `${prefix}-semantic-check`,
      title: 'Parse 2: semantic check (Data Dictionary Cache)',
      explanation: `Is the statement meaningful? Oracle checks that table EMP exists, that the columns exist, and that the user has the ${verb} privilege on EMP. These definitions come from the Data Dictionary Cache in the shared pool.`,
      notes: [
        'If a definition is not cached, Oracle runs recursive SQL against the dictionary tables in the SYSTEM tablespace.',
        'Example failure: ORA-00942: table or view does not exist (also returned when you lack privileges).',
      ],
      whyItMatters:
        'An undersized shared pool means dictionary misses and extra recursive SQL on every parse. ORA-00942 is also returned when the table exists but you have no privilege on it, which confuses many developers.',
      highlight: ['serverProcess', 'dictCache', 'sharedPool'],
      packetPath: ['serverProcess', 'dictCache', 'serverProcess'],
      packetLabel: 'EMP exists? privilege?',
      cameraTarget: CAM.dictCache,
    },
    {
      id: `${prefix}-library-lookup`,
      title: 'Parse 3: hash the SQL and search the Library Cache',
      explanation:
        'Oracle computes a hash value of the exact SQL text (the SQL_ID) and looks in the Library Cache for an existing shared cursor with that hash. This decides between a soft parse and a hard parse.',
      notes: [
        'The text must match exactly: "select" vs "SELECT" or an extra space gives a different hash.',
        'Use the "Soft parse" switch below the timeline to choose which branch to play.',
      ],
      whyItMatters:
        'Applications that build SQL with literals (WHERE empno = 7839, then 7840, ...) create a new SQL_ID every time and flood the shared pool. Bind variables (WHERE empno = :id) let every execution share one cursor.',
      highlight: ['serverProcess', 'libraryCache', 'sharedPool'],
      packetPath: ['serverProcess', 'libraryCache'],
      packetLabel: 'SQL_ID hash',
      cameraTarget: CAM.libraryLookup,
    },
    {
      id: `${prefix}-soft-parse`,
      condition: 'softParse',
      branchLabel: 'Soft parse',
      title: 'Soft parse: cursor found in the Library Cache',
      explanation:
        'A shareable cursor for this exact statement already exists. Oracle reuses its execution plan and skips optimization entirely. This is fast and is why applications should use bind variables.',
      notes: ['Visible as "parse count (total)" increasing while "parse count (hard)" stays the same.'],
      whyItMatters: 'A healthy OLTP system soft parses almost everything. In an AWR report, a high hard-parse rate per second is one of the first things to check.',
      highlight: ['libraryCache', 'serverProcess'],
      packetPath: ['libraryCache', 'serverProcess'],
      packetLabel: 'reuse plan ♻',
      packetColor: '#8cffc1',
      cameraTarget: CAM.sharedPool,
    },
    {
      id: `${prefix}-hard-parse`,
      condition: 'hardParse',
      branchLabel: 'Hard parse',
      title: 'Hard parse: optimizer builds a new execution plan',
      explanation:
        'No shareable cursor exists. The server process runs the optimizer, which uses object statistics from the dictionary to compare access paths (full table scan vs. index unique scan on PK_EMP) and picks the cheapest plan. The new plan is stored in the Library Cache so the next execution can soft parse.',
      notes: [
        'Hard parsing is CPU-heavy and takes shared pool latches/mutexes.',
        blockNeed
          ? 'An INSERT ... VALUES has no access path to choose, so its plan is simple, but it still needs a cursor in the library cache.'
          : 'For empno = 7839 the optimizer will choose INDEX UNIQUE SCAN on PK_EMP then TABLE ACCESS BY ROWID.',
      ],
      whyItMatters:
        'Plans depend on optimizer statistics. Stale or missing statistics are the most common reason a query suddenly picks a bad plan, so gathering stats (DBMS_STATS) is a core DBA task.',
      highlight: ['libraryCache', 'dictCache', 'serverProcess', 'sharedPool'],
      packetPath: ['libraryCache', 'serverProcess', 'libraryCache'],
      packetLabel: 'new plan ⚙',
      packetColor: '#ffb86b',
      cameraTarget: CAM.hardParse,
    },
    {
      id: `${prefix}-buffer-lookup`,
      title: 'Execute: look for the block in the Database Buffer Cache',
      explanation: `Following the plan, the server process needs ${blockNeed ?? 'the block that contains the row for EMPNO 7839'}. It hashes the block address (file# + block#) and looks for that block in the Database Buffer Cache.`,
      notes: [
        isQuery
          ? 'Every block visit here counts as a logical read (consistent get).'
          : `An ${verb} gets the block in current mode ("db block gets"), because it must change the latest version.`,
        'Use the "Cache hit" switch to choose whether the block is already cached.',
      ],
      whyItMatters: 'Logical reads are the main unit of work in Oracle. SQL tuning is mostly about making a statement visit fewer blocks.',
      highlight: ['serverProcess', 'bufferCache'],
      packetPath: ['serverProcess', 'bufferCache'],
      packetLabel: 'need block (file 4, block 151)',
      cameraTarget: CAM.bufferLookup,
    },
    {
      id: `${prefix}-cache-miss`,
      condition: 'cacheMiss',
      branchLabel: 'Cache miss',
      title: 'Cache miss: the server process reads the block from the Data File',
      explanation:
        'The block is not in memory. The server process itself (not DBWn!) reads it from the data file on disk and places it into a free buffer in the buffer cache. This is a physical read, and the most expensive part of the statement.',
      notes: [
        'Wait event: "db file sequential read" (single-block read via index).',
        'The block stays cached so later statements can find it without disk I/O.',
      ],
      whyItMatters:
        'Disk reads are thousands of times slower than memory. "db file sequential read" and "db file scattered read" are often the top wait events in AWR, and "who reads blocks, DBWn or the server process?" is a classic interview trap.',
      highlight: ['serverProcess', 'dataFiles', 'bufferCache'],
      packetPath: ['dataFiles', 'bufferCache'],
      packetLabel: 'data block ▣',
      packetShape: 'cube',
      packetColor: '#56f0a0',
      effects: { block: 'loaded' },
      cameraTarget: CAM.diskRead,
    },
    {
      id: `${prefix}-cache-hit`,
      condition: 'cacheHit',
      branchLabel: 'Cache hit',
      title: 'Cache hit: block already in the buffer cache',
      explanation:
        'Another session (or an earlier run) already brought this block into memory. The server process uses it directly from the buffer cache: a logical read with no disk I/O at all.',
      notes: ['Statistics for this run: physical reads = 0.'],
      whyItMatters: 'This is why a query is often faster the second time you run it, and why you must be careful when comparing timings during tuning.',
      highlight: ['serverProcess', 'bufferCache'],
      packetPath: ['bufferCache'],
      packetLabel: 'logical read ⚡',
      packetShape: 'cube',
      packetColor: '#56f0a0',
      effects: { block: 'hit' },
      cameraTarget: CAM.bufferClose,
    },
  ]
}

// ───────────────────────────────── scenarios ─────────────────────────────────
export const scenarios: Scenario[] = [
  // ── 1. SELECT ──────────────────────────────────────────────────────────────
  {
    id: 'select-query',
    title: 'How a SELECT query works',
    summary:
      'Follow one query from the client to the data block and back: parsing in the shared pool, looking for the block in the buffer cache, reading it from disk on a cache miss, and returning the row.',
    sqlExample: 'SELECT ename, sal FROM emp WHERE empno = 7839;',
    result: { columns: ['ENAME', 'SAL'], rows: [['KING', '5000']] },
    steps: [
      ...makeParseAndReadSteps({ verb: 'SELECT', prefix: 'sel' }),
      {
        id: 'sel-fetch-rows',
        title: 'Fetch: rows go back to the user process',
        explanation:
          'The server process extracts ENAME and SAL from the row in the cached block and sends the result back to the user process over Oracle Net. SQL*Plus displays it.',
        notes: ['A SELECT does not generate redo and does not need LGWR or DBWn.', 'Large results are fetched in batches (array size).'],
        whyItMatters: 'Fetching row by row over a slow network can dominate response time. Raising the client array/fetch size is a cheap, common fix.',
        highlight: ['bufferCache', 'serverProcess', 'userProcess'],
        packetPath: ['bufferCache', 'serverProcess', 'userProcess'],
        packetLabel: '1 row: KING 5000',
        packetColor: '#e9d8ff',
        targetBlock: true,
        showResult: true,
        cameraTarget: CAM.fetch,
      },
    ],
  },

  // ── 2. UPDATE ──────────────────────────────────────────────────────────────
  {
    id: 'update-dml',
    title: 'How an UPDATE works (undo, redo, dirty block)',
    summary:
      'Change one salary and see everything Oracle does to make that change safe: the same parse steps, reading the block, saving the old value as undo, recording the change as redo, and modifying the block in memory so it becomes dirty.',
    sqlExample: 'UPDATE emp SET sal = sal * 1.1 WHERE empno = 7839;',
    result: { columns: ['Result'], rows: [['1 row updated.']] },
    initialState: { scn: 2201456 },
    steps: [
      ...makeParseAndReadSteps({ verb: 'UPDATE', prefix: 'upd' }),
      {
        id: 'upd-undo',
        title: 'Generate undo: save the before image (SAL = 5000)',
        explanation:
          'Before changing anything, the server process records how to reverse the change: an undo record holding the old value SAL = 5000. It is written into an undo segment in the undo tablespace. The transaction gets a slot in the undo segment header, and the row is locked (TX lock).',
        notes: [
          'The undo block itself is a normal block: it is cached in the buffer cache and written to the undo tablespace later by DBWn.',
          'Other sessions that query EMP now will use this undo to see SAL = 5000 (read consistency).',
        ],
        whyItMatters:
          'Undo is what makes ROLLBACK, read consistency and flashback possible. Too little undo space causes ORA-01555 "snapshot too old" and ORA-30036 "unable to extend undo segment".',
        highlight: ['serverProcess', 'undoTablespace', 'bufferCache'],
        packetPath: ['serverProcess', 'undoTablespace'],
        packetLabel: 'undo: old SAL = 5000',
        packetColor: '#d9f99d',
        cameraTarget: CAM.undo,
      },
      {
        id: 'upd-redo',
        title: 'Write change vectors to the Redo Log Buffer',
        explanation:
          'The server process describes the change as redo: one change vector for the undo block and one for the data block (SAL 5000 → 5500). It copies these redo entries into the Redo Log Buffer in the SGA. Redo is written before the block is changed in memory.',
        notes: [
          'Redo protects both the data change AND the undo, so both can be rebuilt after a crash.',
          'LGWR will write this redo to the online redo logs later (at the latest at COMMIT).',
        ],
        whyItMatters:
          'Redo is the heart of Oracle recovery. Without it, nothing could be recovered after a crash or restored from a backup. Heavy redo generation is also a common cause of slow batch jobs.',
        highlight: ['serverProcess', 'redoBuffer'],
        packetPath: ['serverProcess', 'redoBuffer'],
        packetLabel: 'redo: undo + data change',
        packetColor: '#bae6fd',
        cameraTarget: CAM.redoBuffer,
      },
      {
        id: 'upd-modify-block',
        title: 'Modify the block in the buffer cache: it becomes dirty',
        explanation:
          'Now the server process changes the row in the cached block: SAL becomes 5500. The block in memory is now different from the copy on disk, so it is marked dirty (red). Nothing has been written to the data file.',
        notes: [
          'Dirty buffers sit on the checkpoint queue until DBWn writes them.',
          'Only this session sees SAL = 5500 until it commits.',
        ],
        whyItMatters:
          'All changes happen in memory first. This is why Oracle is fast, and why the redo logs are critical: right now the only durable record of this change will be the redo.',
        highlight: ['serverProcess', 'bufferCache'],
        packetPath: ['serverProcess', 'bufferCache'],
        packetLabel: 'SAL 5000 → 5500',
        packetColor: '#ff8a94',
        packetShape: 'cube',
        effects: { block: 'dirty' },
        cameraTarget: CAM.bufferClose,
      },
      {
        id: 'upd-row-updated',
        title: '"1 row updated." returns to the user',
        explanation:
          'The server process tells SQL*Plus that one row was updated. The transaction is still open: it is not committed, the row is locked, and other sessions still see the old salary.',
        notes: ['Next: run the COMMIT scenario to see what makes the change permanent.'],
        whyItMatters:
          'Uncommitted transactions hold row locks. A user who updates a row and goes to lunch blocks everyone else who wants that row: one of the most common "the application is hanging" calls a DBA gets (check V$SESSION.BLOCKING_SESSION).',
        highlight: ['serverProcess', 'userProcess'],
        packetPath: ['serverProcess', 'userProcess'],
        packetLabel: '1 row updated.',
        packetColor: '#e9d8ff',
        showResult: true,
        cameraTarget: CAM.client,
      },
    ],
  },

  // ── 2b. INSERT ─────────────────────────────────────────────────────────────
  {
    id: 'insert-dml',
    title: 'How an INSERT works (undo, redo, dirty block)',
    summary:
      'Add a new employee and follow the same path as an UPDATE: parse, find a block with free space, write a tiny undo record, generate redo, and put the new row into the block, which becomes dirty.',
    sqlExample: "INSERT INTO emp (empno, ename, sal, deptno) VALUES (8001, 'ASHA', 3000, 10);",
    result: { columns: ['Result'], rows: [['1 row created.']] },
    initialState: { scn: 2201456 },
    steps: [
      ...makeParseAndReadSteps({
        verb: 'INSERT',
        prefix: 'ins',
        blockNeed: 'a block of EMP with enough free space for the new row (found through the segment\'s space bitmaps, ASSM)',
      }),
      {
        id: 'ins-undo',
        title: 'Generate undo: how to remove the new row',
        explanation:
          'For an INSERT, the undo record is small: it just says "delete the row at this ROWID". It is written into an undo segment in the undo tablespace, and the transaction gets a slot in the undo segment header.',
        notes: ['Other sessions cannot see the new row until COMMIT.', 'The primary key index PK_EMP also gets a new entry, with its own undo and redo.'],
        whyItMatters:
          'INSERT produces the least undo of the three DML statements, which is why bulk loads are mostly limited by redo and index maintenance rather than undo.',
        highlight: ['serverProcess', 'undoTablespace'],
        packetPath: ['serverProcess', 'undoTablespace'],
        packetLabel: 'undo: delete ROWID',
        packetColor: '#d9f99d',
        cameraTarget: CAM.undo,
      },
      {
        id: 'ins-redo',
        title: 'Write change vectors to the Redo Log Buffer',
        explanation:
          'The server process describes the insert as redo (the full new row, the undo change and the index change) and copies it into the Redo Log Buffer, before the block itself is changed.',
        notes: ['Direct-path inserts (INSERT /*+ APPEND */) into a NOLOGGING table can skip most redo, but those changes cannot be recovered from the redo logs.'],
        whyItMatters:
          'NOLOGGING loads are fast but break recoverability and standby databases until you take a new backup. Many shops enable FORCE LOGGING for this reason.',
        highlight: ['serverProcess', 'redoBuffer'],
        packetPath: ['serverProcess', 'redoBuffer'],
        packetLabel: 'redo: new row + index entry',
        packetColor: '#bae6fd',
        cameraTarget: CAM.redoBuffer,
      },
      {
        id: 'ins-modify-block',
        title: 'Put the new row into the block: it becomes dirty',
        explanation:
          'The server process writes the new row (8001, ASHA, 3000, 10) into the free space of the cached block. The block is now dirty (red): it differs from the copy on disk. DBWn will write it later.',
        whyItMatters:
          'If tables are loaded faster than DBWn can clean buffers, sessions start waiting on "free buffer waits". Large loads are often done with direct-path inserts that bypass the buffer cache.',
        highlight: ['serverProcess', 'bufferCache'],
        packetPath: ['serverProcess', 'bufferCache'],
        packetLabel: 'new row: 8001 ASHA',
        packetColor: '#ff8a94',
        packetShape: 'cube',
        effects: { block: 'dirty' },
        cameraTarget: CAM.bufferClose,
      },
      {
        id: 'ins-row-created',
        title: '"1 row created." returns to the user',
        explanation:
          'SQL*Plus prints "1 row created.". The transaction is still open: run COMMIT to make the new employee visible to everyone, or ROLLBACK to remove it using the undo.',
        whyItMatters: 'A duplicate EMPNO would have failed with ORA-00001 (unique constraint violated) at the index step, a very common application error to explain to developers.',
        highlight: ['serverProcess', 'userProcess'],
        packetPath: ['serverProcess', 'userProcess'],
        packetLabel: '1 row created.',
        packetColor: '#e9d8ff',
        showResult: true,
        cameraTarget: CAM.client,
      },
    ],
  },

  // ── 2c. DELETE ─────────────────────────────────────────────────────────────
  {
    id: 'delete-dml',
    title: 'How a DELETE works (undo, redo, dirty block)',
    summary:
      'Remove an employee. DELETE follows the UPDATE pattern, but its undo is the biggest of all: the whole row must be saved so it can be put back.',
    sqlExample: 'DELETE FROM emp WHERE empno = 7839;',
    result: { columns: ['Result'], rows: [['1 row deleted.']] },
    initialState: { scn: 2201456 },
    steps: [
      ...makeParseAndReadSteps({ verb: 'DELETE', prefix: 'del' }),
      {
        id: 'del-undo',
        title: 'Generate undo: save the whole row',
        explanation:
          'To be able to undo a DELETE, Oracle must keep the entire row (7839, KING, PRESIDENT, 5000, ...) as an undo record. It is written into an undo segment in the undo tablespace and the row is locked.',
        notes: ['Index entries for the row are deleted too, with their own undo.'],
        whyItMatters:
          'Deleting millions of rows generates huge amounts of undo and redo and can take as long to roll back. For removing all rows, TRUNCATE (DDL, almost no undo) is far faster, but it cannot be rolled back.',
        highlight: ['serverProcess', 'undoTablespace'],
        packetPath: ['serverProcess', 'undoTablespace'],
        packetLabel: 'undo: full row (KING ...)',
        packetColor: '#d9f99d',
        cameraTarget: CAM.undo,
      },
      {
        id: 'del-redo',
        title: 'Write change vectors to the Redo Log Buffer',
        explanation: 'Redo describing the row deletion, the index changes and the undo is copied into the Redo Log Buffer, before the block itself is changed.',
        whyItMatters: 'Big deletes can switch the redo logs many times. Watch the alert log and the archive destination space during large purge jobs.',
        highlight: ['serverProcess', 'redoBuffer'],
        packetPath: ['serverProcess', 'redoBuffer'],
        packetLabel: 'redo: delete row',
        packetColor: '#bae6fd',
        cameraTarget: CAM.redoBuffer,
      },
      {
        id: 'del-modify-block',
        title: 'Mark the row as deleted in the block: it becomes dirty',
        explanation:
          'The server process marks the row as deleted in the cached block. The space it used becomes reusable after the transaction commits. The block is now dirty (red) and will be written by DBWn later.',
        notes: ['DELETE does not lower the high water mark or shrink the data file.'],
        whyItMatters:
          '"I deleted half the table but the tablespace is still full" is a classic question. Freed space stays inside the segment; use ALTER TABLE ... SHRINK SPACE or MOVE to give it back.',
        highlight: ['serverProcess', 'bufferCache'],
        packetPath: ['serverProcess', 'bufferCache'],
        packetLabel: 'row 7839 deleted',
        packetColor: '#ff8a94',
        packetShape: 'cube',
        effects: { block: 'dirty' },
        cameraTarget: CAM.bufferClose,
      },
      {
        id: 'del-row-deleted',
        title: '"1 row deleted." returns to the user',
        explanation:
          'SQL*Plus prints "1 row deleted.". Until COMMIT, other sessions still see KING (rebuilt from undo), and ROLLBACK would bring the row back.',
        whyItMatters: 'A forgotten WHERE clause deletes every row. As long as you have not committed, ROLLBACK saves you; after commit you need Flashback or a restore.',
        highlight: ['serverProcess', 'userProcess'],
        packetPath: ['serverProcess', 'userProcess'],
        packetLabel: '1 row deleted.',
        packetColor: '#e9d8ff',
        showResult: true,
        cameraTarget: CAM.client,
      },
    ],
  },

  // ── 3. COMMIT ──────────────────────────────────────────────────────────────
  {
    id: 'commit',
    title: 'How COMMIT works (SCN, LGWR, fast commit)',
    summary:
      'The UPDATE has changed the block in memory (it is dirty). Now the user commits. See the SCN being assigned, LGWR writing the redo to disk, and why the data files are NOT written at commit time.',
    sqlExample: 'COMMIT;',
    result: { columns: ['Result'], rows: [['Commit complete.']] },
    initialState: { block: 'dirty', scn: 2201456, currentRedoGroup: 1, logSequence: 41 },
    steps: [
      {
        id: 'cmt-send',
        title: 'User process sends COMMIT',
        explanation: 'The user types COMMIT. The request goes to the same server process that made the update.',
        whyItMatters: 'Commit frequency is a design decision: committing every row in a loop generates huge overhead (one log file sync each time); never committing holds locks and undo.',
        highlight: ['userProcess', 'serverProcess'],
        packetPath: ['userProcess', 'serverProcess'],
        packetLabel: 'COMMIT',
        packetColor: '#e9d8ff',
        cameraTarget: CAM.client,
      },
      {
        id: 'cmt-scn',
        title: 'A System Change Number (SCN) is assigned',
        explanation:
          'Oracle assigns the transaction a commit SCN, here 2201457. The SCN is the database\'s logical clock: every committed change is ordered by it. Watch the SCN counter in the top-left corner.',
        notes: ['Current value: SELECT current_scn FROM v$database;', 'The transaction is marked committed in its undo segment header slot.'],
        whyItMatters:
          'SCNs are everywhere in DBA work: recovery "until SCN", flashback queries AS OF SCN, Data Guard apply lag, and consistency of backups and exports (FLASHBACK_SCN in Data Pump).',
        highlight: ['serverProcess'],
        packetPath: ['serverProcess'],
        packetLabel: 'SCN 2201457',
        packetColor: '#fde047',
        effects: { scn: 2201457 },
        cameraTarget: CAM.serverClose,
      },
      {
        id: 'cmt-commit-record',
        title: 'Commit record goes into the Redo Log Buffer',
        explanation:
          'A commit record (with the commit SCN) is added to the redo log buffer, after the change vectors from the UPDATE. Then the server process posts LGWR and waits.',
        whyItMatters: 'From here on the session is waiting on "log file sync". If users complain that commits are slow, this wait (and LGWR\'s disk speed) is where you look.',
        highlight: ['serverProcess', 'redoBuffer'],
        packetPath: ['serverProcess', 'redoBuffer'],
        packetLabel: 'commit record @ SCN 2201457',
        packetColor: '#fde047',
        cameraTarget: CAM.redoBuffer,
      },
      {
        id: 'cmt-lgwr-flush',
        title: 'LGWR flushes the redo log buffer to the CURRENT online redo log group',
        explanation:
          'LGWR writes all redo in the buffer, including the UPDATE\'s change vectors and the commit record, sequentially to every member of the current online redo log group (Group 1). Once this write is on disk, the transaction is durable.',
        notes: ['Session wait: "log file sync". LGWR\'s own wait: "log file parallel write".', 'LGWR also writes redo of other sessions in the same write (group commit).'],
        whyItMatters:
          'Durability comes from the redo log, not the data files. Put redo logs on fast, dedicated storage and multiplex them: losing the current redo group can mean losing committed transactions.',
        highlight: ['redoBuffer', 'lgwr', 'redo1'],
        packetPath: ['redoBuffer', 'lgwr', 'redo1'],
        packetLabel: 'redo write (sync)',
        packetColor: '#bae6fd',
        cameraTarget: CAM.lgwrFlush,
      },
      {
        id: 'cmt-complete',
        title: '"Commit complete." returns to the user',
        explanation:
          'LGWR tells the server process the write is done, and the server process returns "Commit complete." to the user. The row lock is released and other sessions now see SAL = 5500.',
        whyItMatters: 'The user gets control back as soon as the REDO is safe, without waiting for the much larger data file writes. This is called "fast commit".',
        highlight: ['lgwr', 'serverProcess', 'userProcess'],
        packetPath: ['lgwr', 'serverProcess', 'userProcess'],
        packetLabel: 'Commit complete.',
        packetColor: '#e9d8ff',
        showResult: true,
        cameraTarget: CAM.commitReturn,
      },
      {
        id: 'cmt-dbwn-idle',
        title: 'DBWn does NOT write the data file at commit',
        explanation:
          'Look at the buffer cache: the block is still red (dirty). COMMIT never makes DBWn write the changed block to the data file. DBWn writes it later, in batches, for example at a checkpoint. If the instance crashed now, the change would be rebuilt from the redo log during instance recovery.',
        notes: [
          'Also true the other way round: DBWn may write UNCOMMITTED changes to disk before a commit. Undo protects them.',
          'Next: run the CHECKPOINT scenario to see the block being written.',
        ],
        whyItMatters:
          '"Does COMMIT write the data to the data files?" is one of the most asked Oracle interview questions. The answer is NO: commit only waits for LGWR. Understanding this explains crash recovery, the write-ahead rule and why redo logs are so important.',
        highlight: ['dbwn', 'bufferCache', 'dataFiles'],
        packetPath: ['bufferCache'],
        targetBlock: true,
        packetLabel: 'still dirty: DBWn not involved',
        packetShape: 'cube',
        packetColor: '#ff8a94',
        cameraTarget: CAM.dbwnIdle,
      },
    ],
  },

  // ── 4. CHECKPOINT ──────────────────────────────────────────────────────────
  {
    id: 'checkpoint',
    title: 'How a CHECKPOINT works (CKPT + DBWn)',
    summary:
      'The committed change is still only in memory (dirty block) and in the redo log. At a checkpoint, CKPT signals DBWn to write dirty blocks to the data files, then records the checkpoint in the control file and data file headers.',
    sqlExample: 'ALTER SYSTEM CHECKPOINT;',
    initialState: { block: 'dirty', scn: 2201457, currentRedoGroup: 1, logSequence: 41 },
    steps: [
      {
        id: 'ckpt-trigger',
        title: 'A checkpoint is triggered',
        explanation:
          'Checkpoints happen for several reasons: a log switch, the incremental checkpoint target (FAST_START_MTTR_TARGET), a tablespace going offline or into backup mode, a clean shutdown, or a DBA running ALTER SYSTEM CHECKPOINT. The checkpoint gets an SCN: 2201460.',
        whyItMatters: 'The checkpoint position decides how much redo SMON has to apply after a crash, so it directly controls how long crash recovery takes.',
        highlight: ['ckpt'],
        packetPath: ['ckpt'],
        packetLabel: 'checkpoint @ SCN 2201460',
        packetColor: '#fde047',
        effects: { scn: 2201460 },
        cameraTarget: CAM.ckpt,
      },
      {
        id: 'ckpt-signal',
        title: 'CKPT signals DBWn',
        explanation: 'CKPT does not write data blocks itself. It tells DBWn to write all dirty buffers up to the checkpoint SCN.',
        whyItMatters: '"Does CKPT write data blocks?" is another interview classic. CKPT coordinates and records; DBWn does the writing.',
        highlight: ['ckpt', 'dbwn'],
        packetPath: ['ckpt', 'dbwn'],
        packetLabel: 'write dirty buffers',
        packetColor: '#fdba74',
        cameraTarget: CAM.ckptDbwn,
      },
      {
        id: 'ckpt-dbwn-write',
        title: 'DBWn writes the dirty block to the data file',
        explanation:
          'DBWn takes the dirty buffer from the buffer cache and writes it to its data file. The block in memory is now the same as on disk, so it is clean again (back to blue). It stays in the cache for future reads.',
        notes: [
          'Write-ahead rule: DBWn only writes a block after LGWR has written the redo that describes its changes.',
          'DBWn writes many blocks per I/O, in the background. Users do not wait for it.',
        ],
        whyItMatters:
          'If DBWn cannot keep up, sessions wait on "free buffer waits" because there is no clean buffer to read new blocks into. More DBWn processes (DB_WRITER_PROCESSES) or async I/O are the usual fixes.',
        highlight: ['bufferCache', 'dbwn', 'dataFiles'],
        packetPath: ['bufferCache', 'dbwn', 'dataFiles'],
        packetLabel: 'dirty block → disk',
        packetShape: 'cube',
        packetColor: '#ff8a94',
        effects: { block: 'written' },
        cameraTarget: CAM.dbwnWrite,
      },
      {
        id: 'ckpt-headers',
        title: 'CKPT updates the control file and the data file headers',
        explanation:
          'When the writes are done, CKPT records the checkpoint SCN (2201460) in the control file and in the header of every data file. This marks the point from which recovery would have to start.',
        notes: ['Compare: SELECT checkpoint_change# FROM v$database; and FROM v$datafile_header;'],
        whyItMatters:
          'At startup Oracle compares the checkpoint SCN in the control file with the one in each data file header. A mismatch is how it knows a file needs media recovery ("ORA-01113: file needs media recovery").',
        highlight: ['ckpt', 'controlFiles', 'dataFiles'],
        packetPath: ['ckpt', 'controlFiles', 'ckpt', 'dataFiles'],
        packetLabel: 'checkpoint SCN 2201460',
        packetColor: '#fde047',
        cameraTarget: CAM.ckptHeaders,
      },
      {
        id: 'ckpt-result',
        title: 'Older redo is no longer needed for crash recovery',
        explanation:
          'All changes up to SCN 2201460 are now in the data files. Redo older than the checkpoint is no longer needed for instance recovery, so those redo log groups can become INACTIVE and be reused (after archiving in ARCHIVELOG mode).',
        whyItMatters:
          'Too-small redo logs cause frequent log switches and checkpoints and the alert log message "checkpoint not complete": every session freezes until DBWn catches up. Sizing redo logs correctly prevents this.',
        highlight: ['ckpt', 'redo1', 'redo2', 'redo3'],
        packetPath: ['redo1'],
        packetLabel: 'redo before SCN 2201460: not needed for crash recovery',
        packetColor: '#bae6fd',
        cameraTarget: CAM.redoFiles,
      },
    ],
  },

  // ── 5. LOG SWITCH ──────────────────────────────────────────────────────────
  {
    id: 'log-switch',
    title: 'How a LOG SWITCH works (LGWR + ARCn)',
    summary:
      'LGWR writes to one online redo log group at a time. When it fills up, LGWR switches to the next group. In ARCHIVELOG mode, ARCn then copies the filled group to an archived log. Use the ARCHIVELOG switch to compare both modes.',
    sqlExample: 'ALTER SYSTEM SWITCH LOGFILE;',
    initialState: { block: 'present', scn: 2201460, currentRedoGroup: 1, logSequence: 41 },
    steps: [
      {
        id: 'ls-fill',
        title: 'Redo keeps flowing until the CURRENT group is full',
        explanation:
          'Sessions keep generating redo and LGWR keeps writing it to Group 1 (CURRENT, log sequence 41). Online redo logs have a fixed size, so Group 1 eventually fills up.',
        notes: ['Check status with: SELECT group#, sequence#, status, archived FROM v$log;'],
        whyItMatters: 'The size of the redo logs decides how often switches happen. Oracle\'s usual guidance is roughly one switch every 15 to 20 minutes at peak load.',
        highlight: ['redoBuffer', 'lgwr', 'redo1'],
        packetPath: ['redoBuffer', 'lgwr', 'redo1'],
        packetLabel: 'Group 1: 100% full',
        packetColor: '#bae6fd',
        cameraTarget: CAM.redoFiles,
      },
      {
        id: 'ls-switch',
        title: 'Log switch: LGWR moves to the next group',
        explanation:
          'LGWR closes Group 1 and starts writing to Group 2, which becomes CURRENT with a new log sequence number (42). Group 1 becomes ACTIVE: it is still needed for crash recovery until the checkpoint it triggered completes.',
        notes: ['A log switch also triggers a checkpoint.', 'Watch the CURRENT badge move from G1 to G2.'],
        whyItMatters: 'The alert log records every switch ("Thread 1 advanced to log sequence 42"). Counting them per hour is a quick health check of redo sizing.',
        highlight: ['lgwr', 'redo1', 'redo2'],
        packetPath: ['lgwr', 'redo2'],
        packetLabel: 'switch → Group 2 (seq 42)',
        packetColor: '#fde047',
        effects: { currentRedoGroup: 2, logSequence: 42, scn: 2201475 },
        cameraTarget: CAM.redoFiles,
      },
      {
        id: 'ls-archive',
        condition: 'archivelog',
        branchLabel: 'ARCHIVELOG',
        title: 'ARCn copies the filled group to an archived log',
        explanation:
          'Because the database is in ARCHIVELOG mode, ARCn reads the filled Group 1 and copies it to the archive destination as archived log sequence 41. Group 1 cannot be reused until this copy is complete.',
        notes: ['Archived logs are listed in V$ARCHIVED_LOG and usually stored in the Fast Recovery Area.'],
        whyItMatters:
          'Archived logs plus a backup let you recover to any point in time, take online (hot) backups, and feed Data Guard standbys. But if the archive destination fills up, ARCn stops and the whole database hangs at the next switch.',
        highlight: ['redo1', 'arcn', 'archivedLogs'],
        packetPath: ['redo1', 'arcn', 'archivedLogs'],
        packetLabel: 'archive seq 41',
        packetColor: '#bbf7d0',
        cameraTarget: CAM.archive,
      },
      {
        id: 'ls-noarchive',
        condition: 'noarchivelog',
        branchLabel: 'NOARCHIVELOG',
        title: 'NOARCHIVELOG: the filled group will simply be overwritten',
        explanation:
          'In NOARCHIVELOG mode ARCn does nothing. Once the checkpoint completes, Group 1 is INACTIVE and LGWR will overwrite it when the cycle comes back around. That redo is gone forever.',
        notes: ['Check the mode with: ARCHIVE LOG LIST (or SELECT log_mode FROM v$database).'],
        whyItMatters:
          'Without archived logs you can only restore the last full cold backup: every change since then is lost. Almost every production database runs in ARCHIVELOG mode.',
        highlight: ['redo1'],
        packetPath: ['redo1'],
        packetLabel: 'not archived: will be overwritten',
        packetColor: '#fca5a5',
        cameraTarget: CAM.redoFiles,
      },
      {
        id: 'ls-cycle',
        title: 'The groups are reused in a circle: 1 → 2 → 3 → 1',
        explanation:
          'LGWR continues in Group 2, then Group 3, then comes back to Group 1. It can only reuse Group 1 if its checkpoint is complete and, in ARCHIVELOG mode, it has been archived.',
        notes: ['If it cannot, LGWR waits: "checkpoint not complete" or "log file switch (archiving needed)".'],
        whyItMatters:
          'Those two waits freeze every session that wants to change data. Enough groups, large enough logs, and a healthy archive destination keep the database flowing.',
        highlight: ['lgwr', 'redo1', 'redo2', 'redo3'],
        packetPath: ['lgwr', 'redo2'],
        packetLabel: 'G1 → G2 → G3 → G1',
        packetColor: '#bae6fd',
        cameraTarget: CAM.redoFiles,
      },
    ],
  },
  // ── 6. CONNECTING ──────────────────────────────────────────────────────────
  {
    id: 'connect',
    title: 'Connecting to Oracle (listener, server process, PGA)',
    summary:
      'What happens between typing sqlplus hr@orclpdb and getting the SQL> prompt: name resolution, the listener on port 1521, a server process being created, memory being allocated and the session being authenticated. Turn on the Shared Server switch to see dispatchers instead of a dedicated server process.',
    sqlExample: 'sqlplus hr/********@//db01:1521/orclpdb',
    result: { columns: ['Result'], rows: [['Connected.']] },
    initialState: { instanceStatus: 'OPEN', absent: ['serverProcess', 'pga'] },
    steps: [
      {
        id: 'con-request',
        title: 'User process sends a connect request to the listener (port 1521)',
        explanation:
          'The client resolves the connect identifier (tnsnames.ora, EZConnect //host:port/service, or LDAP) to a host, a port and a service name, then opens a TCP connection to the listener on the database server, usually on port 1521.',
        notes: ['Test it with: tnsping orclpdb (checks the listener is reachable, not the login).', 'No listener on that host/port → ORA-12541: TNS:no listener.'],
        whyItMatters:
          'Most "I can\'t connect" tickets are solved at this step: a wrong host, port or service name, a firewall blocking 1521, or a tnsnames.ora entry pointing to the wrong server.',
        highlight: ['userProcess', 'listener'],
        packetPath: ['userProcess', 'listener'],
        packetLabel: 'CONNECT orclpdb @ db01:1521',
        packetColor: '#e9d8ff',
        cameraTarget: CAM.connect,
      },
      {
        id: 'con-service',
        title: 'Listener checks that it knows the requested service',
        explanation:
          'The listener looks up the service name in its list of services. The database registers its services with the listener automatically (the LREG background process), so the listener knows which instance can serve "orclpdb" and how.',
        notes: ['Check with: lsnrctl status / lsnrctl services.', 'Unknown service → ORA-12514: TNS:listener does not currently know of service requested.'],
        whyItMatters:
          'ORA-12514 right after a database restart usually just means the instance has not registered yet (or LOCAL_LISTENER is wrong). Knowing about dynamic registration saves a lot of panic.',
        highlight: ['listener'],
        packetPath: ['listener'],
        packetLabel: 'service orclpdb? ✓ registered',
        packetColor: '#d2b3ff',
        cameraTarget: CAM.connect,
      },
      {
        id: 'con-spawn',
        condition: 'dedicatedServer',
        branchLabel: 'Dedicated',
        title: 'Listener spawns a dedicated server process',
        explanation:
          'In dedicated server mode (the default) the listener asks the operating system to start a new server process (on Linux: oracleORCL (LOCAL=NO)) just for this client, and hands the network connection over to it.',
        notes: ['One client connection = one OS process on the database server.', 'Too many → ORA-00020: maximum number of processes exceeded.'],
        whyItMatters:
          'Every dedicated connection costs an OS process and memory. Applications that open thousands of connections can exhaust PROCESSES or RAM, which is why connection pools exist.',
        highlight: ['listener', 'serverProcess'],
        packetPath: ['listener', 'serverProcess'],
        packetLabel: 'spawn server process',
        packetColor: '#fdba74',
        effects: { show: ['serverProcess'] },
        cameraTarget: CAM.spawn,
      },
      {
        id: 'con-pga',
        condition: 'dedicatedServer',
        branchLabel: 'Dedicated',
        title: 'PGA is allocated for the new server process',
        explanation:
          'The new server process gets its own private memory, the PGA. In dedicated mode the session memory (UGA: logon information, session variables, cursor state) lives inside this PGA.',
        whyItMatters: 'Total PGA grows with the number of sessions. PGA_AGGREGATE_LIMIT protects the server: when it is hit, the sessions using the most PGA are killed.',
        highlight: ['serverProcess', 'pga'],
        packetPath: ['serverProcess', 'pga'],
        packetLabel: 'allocate PGA (UGA inside)',
        packetColor: '#8cc2ff',
        effects: { show: ['pga'] },
        cameraTarget: CAM.serverClose,
      },
      {
        id: 'con-direct',
        condition: 'dedicatedServer',
        branchLabel: 'Dedicated',
        title: 'Client and server process now talk directly',
        explanation:
          'The listener has stepped out. From now on the user process talks directly to its own server process over this connection. The listener is no longer involved in anything this session does.',
        whyItMatters: 'This is why stopping or restarting the listener does not disconnect existing sessions: only new connections are affected.',
        highlight: ['userProcess', 'serverProcess'],
        packetPath: ['userProcess', 'serverProcess'],
        packetLabel: 'direct connection',
        packetColor: '#e9d8ff',
        cameraTarget: CAM.client,
      },
      {
        id: 'con-dispatcher',
        condition: 'sharedServer',
        branchLabel: 'Shared Server',
        title: 'Listener hands the connection to a dispatcher',
        explanation:
          'In Shared Server mode no new process is started. The listener passes the connection to the least-loaded dispatcher (D000). One dispatcher can handle hundreds of client connections.',
        notes: ['Clients can still force a dedicated server with (SERVER=DEDICATED) in the connect descriptor.'],
        whyItMatters: 'Shared Server lets a database serve far more connections than it could start processes for. But DBA work (SYSDBA, RMAN) and long batch jobs should always use dedicated servers.',
        highlight: ['listener', 'dispatcher'],
        packetPath: ['listener', 'dispatcher'],
        packetLabel: 'hand off to D000',
        packetColor: '#fdba74',
        cameraTarget: CAM.shared,
      },
      {
        id: 'con-queue',
        condition: 'sharedServer',
        branchLabel: 'Shared Server',
        title: 'Requests go through queues in the SGA to a shared server',
        explanation:
          'The client sends its requests to the dispatcher. The dispatcher puts each request on the request queue in the SGA; any idle shared server process (S000, S001...) takes it, runs it, and puts the answer on the dispatcher\'s response queue. Session memory (UGA) is kept in the Large Pool so any shared server can serve any session.',
        notes: ['No private PGA for the session: the UGA moves into the SGA (Large Pool).', 'Views: V$QUEUE, V$SHARED_SERVER, V$CIRCUIT.'],
        whyItMatters:
          'If the Large Pool is too small, Shared Server sessions fail with ORA-04031 errors. Long-running queries hog a shared server and make every other session wait in the queue.',
        highlight: ['userProcess', 'dispatcher', 'largePool', 'sharedServers'],
        packetPath: ['userProcess', 'dispatcher', 'largePool', 'sharedServers'],
        packetLabel: 'request queue → S000',
        packetColor: '#fdba74',
        cameraTarget: CAM.shared,
      },
      {
        id: 'con-auth-dedicated',
        condition: 'dedicatedServer',
        branchLabel: 'Dedicated',
        title: 'Authentication and session creation: "Connected."',
        explanation:
          'The server process checks the username and password hash against the data dictionary and that the user has the CREATE SESSION privilege. A session is created (it now appears in V$SESSION) and the client prints "Connected.".',
        notes: ['Wrong password → ORA-01017. Locked account → ORA-28000.'],
        whyItMatters: 'Repeated failed logins can lock an account (FAILED_LOGIN_ATTEMPTS in the profile), a classic cause of application outages after a password change.',
        highlight: ['serverProcess', 'dictCache', 'userProcess'],
        packetPath: ['serverProcess', 'dictCache', 'serverProcess', 'userProcess'],
        packetLabel: 'Connected.',
        packetColor: '#8cffc1',
        showResult: true,
        cameraTarget: CAM.dictCache,
      },
      {
        id: 'con-auth-shared',
        condition: 'sharedServer',
        branchLabel: 'Shared Server',
        title: 'Authentication and session creation: "Connected."',
        explanation:
          'A shared server checks the credentials and the CREATE SESSION privilege against the data dictionary, the session is created (V$SESSION shows SERVER = SHARED), and the answer goes back through the dispatcher to the client.',
        whyItMatters: 'Seeing SERVER = SHARED or NONE in V$SESSION tells you a session is using Shared Server, which matters when you trace or tune it.',
        highlight: ['sharedServers', 'dictCache', 'dispatcher', 'userProcess'],
        packetPath: ['sharedServers', 'dictCache', 'sharedServers', 'dispatcher', 'userProcess'],
        packetLabel: 'Connected.',
        packetColor: '#8cffc1',
        showResult: true,
        cameraTarget: CAM.shared,
      },
    ],
  },

  // ── 7. STARTUP ─────────────────────────────────────────────────────────────
  {
    id: 'startup',
    title: 'Instance startup: NOMOUNT → MOUNT → OPEN',
    summary:
      'Start from a shut-down database and watch STARTUP go through its three stages: NOMOUNT (parameter file read, SGA allocated, background processes started), MOUNT (control files opened) and OPEN (data files and online redo logs opened).',
    sqlExample: 'STARTUP;   -- same as STARTUP NOMOUNT; ALTER DATABASE MOUNT; ALTER DATABASE OPEN;',
    initialState: { instanceStatus: 'SHUTDOWN', block: 'absent', absent: [...INSTANCE_PARTS, 'serverProcess', 'pga'], closed: DB_FILES },
    steps: [
      {
        id: 'st-connect',
        title: 'DBA connects AS SYSDBA to an idle instance',
        explanation:
          'Nothing is running yet: no SGA, no background processes, all files closed. The DBA runs sqlplus / as sysdba. Because the dictionary is not available, SYSDBA is authenticated by the operating system (dba group) or, for remote connections, by the password file. SQL*Plus answers "Connected to an idle instance."',
        whyItMatters: 'This is why SYSDBA can always log in, even when the database is down, and why the password file must be kept in sync (and copied to standbys).',
        highlight: ['userProcess', 'serverProcess', 'passwordFile'],
        packetPath: ['userProcess', 'passwordFile'],
        packetLabel: 'connect / as sysdba',
        packetColor: '#e9d8ff',
        effects: { show: ['serverProcess', 'pga'] },
        cameraTarget: CAM.startupSpfile,
      },
      {
        id: 'st-spfile',
        title: 'NOMOUNT 1: the parameter file (SPFILE) is read',
        explanation:
          'STARTUP looks for spfile<SID>.ora, then spfile.ora, then init<SID>.ora in $ORACLE_HOME/dbs. The parameters decide the SGA size, process limits, the control file locations and much more.',
        notes: ['Typo in a parameter → the instance will not even reach NOMOUNT (e.g. LRM-00101, ORA-01078).'],
        whyItMatters:
          'A bad change written with SCOPE=SPFILE only bites at the next restart. Keep a PFILE backup (CREATE PFILE FROM SPFILE) so you can always start the instance.',
        highlight: ['spfile', 'instance'],
        packetPath: ['spfile', 'sga'],
        packetLabel: 'read init parameters',
        packetColor: '#c9ffe1',
        cameraTarget: CAM.startupSpfile,
      },
      {
        id: 'st-nomount',
        title: 'NOMOUNT 2: SGA allocated and background processes started',
        explanation:
          'Oracle allocates the SGA in shared memory and starts the background processes (PMON, SMON, DBWn, LGWR, CKPT, MMON, ...). The instance now exists, but no database is attached to it: no data files, redo logs or even control files are open.',
        notes: ['V$INSTANCE.STATUS = STARTED.', 'NOMOUNT is used to create a database or restore a control file with RMAN.'],
        whyItMatters:
          'If the server does not have enough memory or huge pages / shared memory limits are wrong, startup fails right here (ORA-27102: out of memory). NOMOUNT is also the starting point for RMAN duplicate and control file restores.',
        highlight: ['instance', ...INSTANCE_PARTS],
        packetPath: ['sga'],
        packetLabel: 'SGA allocated, processes started',
        packetColor: '#8cc2ff',
        effects: { show: INSTANCE_PARTS, instanceStatus: 'NOMOUNT' },
        cameraTarget: CAM.overview,
      },
      {
        id: 'st-mount',
        title: 'MOUNT: the control files are opened',
        explanation:
          'Oracle opens every control file listed in CONTROL_FILES and reads the database structure: the database name, and the names and locations of all data files and online redo logs. The database is now associated with the instance, but the data files are still closed.',
        notes: ['V$INSTANCE.STATUS = MOUNTED.', 'Missing or mismatched control file copy → ORA-00205: error in identifying control file.'],
        whyItMatters:
          'MOUNT is where many DBA tasks are done: switching ARCHIVELOG mode, renaming data files, full database recovery with RMAN, and managing a physical standby.',
        highlight: ['controlFiles', 'sga'],
        packetPath: ['controlFiles', 'sga'],
        packetLabel: 'DB name, file list, SCNs',
        packetColor: '#c9ffe1',
        effects: { open: ['controlFiles'], instanceStatus: 'MOUNTED' },
        cameraTarget: CAM.startupMount,
      },
      {
        id: 'st-open',
        title: 'OPEN: data files and online redo logs are opened',
        explanation:
          'Oracle opens every online data file and the online redo log groups. SMON checks that the data file headers are consistent with the control file (same checkpoint SCN). If they are not, because the instance crashed, instance recovery runs automatically first.',
        notes: ['V$DATABASE.OPEN_MODE = READ WRITE.', 'Missing data file → ORA-01157; file needs recovery → ORA-01113.'],
        whyItMatters:
          'Errors at OPEN tell you exactly which file is missing or out of date. Knowing which stage failed narrows the problem to the parameter file, the control files or the data files.',
        highlight: ['dataFiles', 'undoTablespace', 'redo1', 'redo2', 'redo3', 'smon'],
        packetPath: ['sga', 'dataFiles'],
        packetLabel: 'open data files + redo logs',
        packetColor: '#c9ffe1',
        effects: { open: OPEN_FILES, instanceStatus: 'OPEN', currentRedoGroup: 2, logSequence: 42 },
        cameraTarget: CAM.startupOpen,
      },
      {
        id: 'st-register',
        title: 'Services are registered with the listener: users can connect',
        explanation:
          'The LREG process registers the database services with the listener. From now on, application users can connect through the listener, and the database is fully available.',
        notes: ['Force registration with: ALTER SYSTEM REGISTER;'],
        whyItMatters: 'After a restart, connections can fail for a few seconds until registration happens. Applications should retry instead of failing hard.',
        highlight: ['listener', 'instance'],
        packetPath: ['sga', 'listener'],
        packetLabel: 'register services (LREG)',
        packetColor: '#d2b3ff',
        cameraTarget: CAM.overview,
      },
    ],
  },

  // ── 8. CRASH & RECOVERY ────────────────────────────────────────────────────
  {
    id: 'crash-recovery',
    title: 'Instance crash & recovery (SMON roll forward / roll back)',
    summary:
      'Two transactions are in memory: one COMMITTED (KING\'s raise, only in the redo log so far) and one NOT committed. The instance crashes and the SGA is lost. At the next startup SMON rolls forward with redo and rolls back with undo so that the database is consistent again, without losing a single committed change.',
    sqlExample: 'SHUTDOWN ABORT;   -- or a power failure, an OS crash, a killed background process...',
    initialState: { instanceStatus: 'OPEN', block: 'dirty', scn: 2201500, currentRedoGroup: 2, logSequence: 42 },
    steps: [
      {
        id: 'cr-before',
        title: 'Before the crash: changes are still only in memory',
        explanation:
          'Transaction A (KING\'s salary 5000 → 5500) is COMMITTED: its redo is safe in the online redo log, but the changed block is still dirty in the buffer cache. Transaction B (another update) is NOT committed. The data files on disk do not contain either change yet.',
        whyItMatters: 'This situation is completely normal and happens all the time. It is safe only because of the redo log; this is the whole point of the write-ahead logging design.',
        highlight: ['bufferCache', 'redo2'],
        packetPath: ['bufferCache'],
        targetBlock: true,
        packetLabel: 'committed, not yet on disk',
        packetShape: 'cube',
        packetColor: '#ff8a94',
        cameraTarget: CAM.overview,
      },
      {
        id: 'cr-crash',
        title: 'CRASH: the instance dies and the SGA is lost',
        explanation:
          'Power failure, an OS crash, SHUTDOWN ABORT or a critical background process dying: the instance disappears instantly. Everything in memory is gone, including the dirty block with KING\'s committed change. No checkpoint was taken and the files were not closed cleanly.',
        notes: ['The files on disk survive. The alert log shows the reason for the termination.'],
        whyItMatters:
          'After a crash, the database is not "corrupted": the files are just inconsistent. Oracle fixes this automatically at the next startup. Understanding this keeps you calm at 3 a.m.',
        highlight: ['instance'],
        packetPath: ['sga'],
        packetLabel: '💥 instance crashed',
        packetColor: '#ff3b4e',
        effects: { instanceStatus: 'CRASHED', alert: ['instance'], hide: [...INSTANCE_PARTS, 'serverProcess', 'pga'], close: DB_FILES, block: 'absent' },
        cameraTarget: CAM.overview,
      },
      {
        id: 'cr-startup',
        title: 'STARTUP: NOMOUNT and MOUNT as usual',
        explanation:
          'The DBA (or Oracle Restart / Clusterware) runs STARTUP. The SPFILE is read, a new SGA is allocated, background processes start (NOMOUNT), and the control files are opened (MOUNT).',
        whyItMatters: 'Instance recovery needs no DBA action: you just start the instance. Only media recovery (a lost or damaged file) needs RMAN.',
        highlight: ['spfile', 'instance', 'controlFiles'],
        packetPath: ['spfile', 'sga'],
        packetLabel: 'STARTUP',
        packetColor: '#c9ffe1',
        effects: { instanceStatus: 'MOUNTED', clearAlert: ['instance'], show: INSTANCE_PARTS, open: ['controlFiles'] },
        cameraTarget: CAM.startupSpfile,
      },
      {
        id: 'cr-detect',
        title: 'Oracle detects that instance recovery is needed',
        explanation:
          'When opening, Oracle sees that the data files were not closed cleanly: their headers still show the last checkpoint SCN and the control file says the database was open. Recovery must start at the checkpoint position recorded by CKPT.',
        whyItMatters: 'The distance between the last checkpoint and the end of the redo decides how long recovery takes. FAST_START_MTTR_TARGET lets you control it.',
        highlight: ['controlFiles', 'smon', 'dataFiles'],
        packetPath: ['controlFiles', 'smon'],
        packetLabel: 'not closed cleanly → recover',
        packetColor: '#fde047',
        effects: { instanceStatus: 'OPENING: recovery', open: OPEN_FILES },
        cameraTarget: CAM.recovery,
      },
      {
        id: 'cr-roll-forward',
        title: 'SMON roll forward: apply redo from the online redo logs',
        explanation:
          'SMON reads the online redo logs from the checkpoint position to the end and re-applies every change to the data blocks (reading them into the buffer cache). This brings back KING\'s committed change, but also transaction B\'s uncommitted change and the undo for it: redo replays everything.',
        notes: ['Also called cache recovery. Only ONLINE redo logs are needed, never archived logs.', 'The alert log shows "Started redo application ... Completed redo application".'],
        whyItMatters:
          'This is why committed transactions are never lost in a crash, and why losing the CURRENT online redo log group is so serious: it is the only copy of recent committed changes.',
        highlight: ['redo2', 'smon', 'bufferCache'],
        packetPath: ['redo2', 'smon', 'bufferCache'],
        packetLabel: 'apply redo → changes rebuilt',
        packetColor: '#bae6fd',
        effects: { block: 'dirty', scn: 2201500 },
        cameraTarget: CAM.recovery,
      },
      {
        id: 'cr-open',
        title: 'The database OPENS',
        explanation:
          'As soon as roll forward is finished, the database is opened and users can work again. Transaction B is still in the blocks, but its rows stay locked until it is rolled back.',
        notes: ['This is "fast-start" recovery: users do not wait for the roll back phase.'],
        whyItMatters: 'Opening before roll back finishes keeps downtime short. Users only wait if they hit a row still locked by a dead transaction.',
        highlight: ['instance', 'smon'],
        packetPath: ['smon'],
        packetLabel: 'OPEN',
        packetColor: '#8cffc1',
        effects: { instanceStatus: 'OPEN' },
        cameraTarget: CAM.overview,
      },
      {
        id: 'cr-roll-back',
        title: 'SMON roll back: undo uncommitted transactions',
        explanation:
          'Using the undo records (which were themselves recovered by roll forward), SMON and parallel recovery slaves roll back transaction B because it never committed. KING\'s committed change stays. The database is now exactly as it was at the moment of the crash, with only committed data.',
        notes: ['Also called transaction recovery. Progress: V$FAST_START_TRANSACTIONS.'],
        whyItMatters:
          'Redo guarantees no committed change is lost; undo guarantees no uncommitted change survives. Together they give you consistency after any crash, the "C" and "D" in ACID.',
        highlight: ['undoTablespace', 'smon', 'bufferCache'],
        packetPath: ['undoTablespace', 'smon', 'bufferCache'],
        packetLabel: 'undo uncommitted txn B',
        packetColor: '#d9f99d',
        cameraTarget: CAM.rollback,
      },
      {
        id: 'cr-pmon',
        title: 'Related: when only one user process fails, PMON cleans up',
        explanation:
          'Not every failure is an instance crash. If one client dies (laptop closed, network cut, process killed), the instance keeps running. PMON (with its helper processes CLMN/CLnn) detects the dead session, rolls back its open transaction, releases its locks and frees its server process and PGA.',
        notes: ['Without this, a dead session would hold row locks forever.'],
        whyItMatters: 'This is why killed sessions sometimes stay "KILLED" for a while in V$SESSION: PMON is still rolling back a big transaction before it can release the locks.',
        highlight: ['pmon', 'serverProcess', 'userProcess'],
        packetPath: ['pmon', 'serverProcess'],
        packetLabel: 'clean up dead session',
        packetColor: '#fdba74',
        cameraTarget: CAM.fetch,
      },
    ],
  },
]

export const scenarioById: Record<string, Scenario> = Object.fromEntries(scenarios.map((s) => [s.id, s]))

/** Returns the steps that apply for the chosen simulation options (branch resolution). */
export function resolveSteps(scenario: Scenario, options: SimulationOptions): ScenarioStep[] {
  return scenario.steps.filter((step) => conditionMatches(step.condition, options))
}

function conditionMatches(condition: ScenarioStep['condition'], options: SimulationOptions): boolean {
  switch (condition) {
    case 'cacheHit':
      return options.cacheHit
    case 'cacheMiss':
      return !options.cacheHit
    case 'softParse':
      return options.softParse
    case 'hardParse':
      return !options.softParse
    case 'archivelog':
      return options.archivelog
    case 'noarchivelog':
      return !options.archivelog
    case 'sharedServer':
      return options.sharedServer
    case 'dedicatedServer':
      return !options.sharedServer
    default:
      return true
  }
}

/** Which simulation switches matter for a scenario (only those are shown in the UI). */
export function optionsUsedBy(scenario: Scenario): (keyof SimulationOptions)[] {
  const used = new Set<keyof SimulationOptions>()
  for (const step of scenario.steps) {
    if (step.condition === 'cacheHit' || step.condition === 'cacheMiss') used.add('cacheHit')
    if (step.condition === 'softParse' || step.condition === 'hardParse') used.add('softParse')
    if (step.condition === 'archivelog' || step.condition === 'noarchivelog') used.add('archivelog')
    if (step.condition === 'sharedServer' || step.condition === 'dedicatedServer') used.add('sharedServer')
  }
  return [...used]
}
