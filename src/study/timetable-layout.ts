import type { Course } from './model.ts'

type Block = { course: Course; first: number; last: number; lane: number; lanes: number }

/** Use the displayed rows, so hidden periods do not leave gaps in a continuous block. */
export function timetableBlocks(courses: Course[], periods: number[]): Block[] {
  const blocks: Block[] = []
  let cluster: Block[] = []
  let laneEnds: number[] = []
  let end = -1
  const flush = () => {
    for (const block of cluster) blocks.push({ ...block, lanes: laneEnds.length })
    cluster = []
    laneEnds = []
    end = -1
  }
  for (const course of [...courses].sort((a, b) => a.start - b.start || a.end - b.end)) {
    const first = periods.findIndex(period => period >= course.start && period <= course.end)
    if (first < 0) continue
    let last = first
    while (last + 1 < periods.length && periods[last + 1] <= course.end) last += 1
    if (first > end) flush()
    const free = laneEnds.findIndex(lastRow => lastRow < first)
    const lane = free < 0 ? laneEnds.length : free
    laneEnds[lane] = last
    end = Math.max(end, last)
    cluster.push({ course, first, last, lane, lanes: 1 })
  }
  flush()
  return blocks
}
