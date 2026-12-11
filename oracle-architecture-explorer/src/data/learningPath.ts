/** The learning path: levels, each made of scenarios in a suggested order. */
export interface LearningLevel {
  id: 'beginner' | 'intermediate' | 'advanced'
  title: string
  description: string
  scenarioIds: string[]
}

export const learningPath: LearningLevel[] = [
  {
    id: 'beginner',
    title: 'Beginner',
    description: 'How you reach the database and how it comes to life: connecting, instance startup and your first query.',
    scenarioIds: ['connect', 'startup', 'select-query'],
  },
  {
    id: 'intermediate',
    title: 'Intermediate',
    description: 'Changing data safely: undo, redo, dirty blocks and what COMMIT really does.',
    scenarioIds: ['update-dml', 'insert-dml', 'delete-dml', 'commit'],
  },
  {
    id: 'advanced',
    title: 'Advanced',
    description: 'Behind the scenes: checkpoints, log switches and archiving, and how Oracle recovers from a crash.',
    scenarioIds: ['checkpoint', 'log-switch', 'crash-recovery'],
  },
]

/** A scenario counts as mastered when it was played to the end and its quiz scored 4/5 or better. */
export const PASS_SCORE = 4
