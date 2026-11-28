/** Seen means on screen for a second without a break: src/lib/dwell.ts. */
import assert from 'node:assert/strict'
import { afterEach, beforeEach, describe, it, mock } from 'node:test'
import { DwellTracker } from '../src/lib/dwell.ts'

let seen: string[]
let tracker: DwellTracker<object>
const card = () => ({})

beforeEach(() => {
  mock.timers.enable({ apis: ['setTimeout'] })
  seen = []
  tracker = new DwellTracker((id) => seen.push(id), 1000)
})
afterEach(() => mock.timers.reset())

describe('a card', () => {
  it('counts after a full second on screen, not before', () => {
    tracker.show(card(), 'a')
    mock.timers.tick(999)
    assert.deepEqual(seen, [])
    mock.timers.tick(1)
    assert.deepEqual(seen, ['a'])
    mock.timers.tick(60_000)
    assert.deepEqual(seen, ['a'])
  })

  it('that is scrolled past does not count', () => {
    const a = card()
    tracker.show(a, 'a')
    mock.timers.tick(900)
    tracker.hide(a)
    mock.timers.tick(5000)
    assert.deepEqual(seen, [])
  })

  it('that comes back starts over: the second is without a break', () => {
    const a = card()
    tracker.show(a, 'a')
    mock.timers.tick(700)
    tracker.hide(a)
    tracker.show(a, 'a')
    mock.timers.tick(700)
    assert.deepEqual(seen, [])
    mock.timers.tick(300)
    assert.deepEqual(seen, ['a'])
  })

  it('reported again while it is there keeps its time', () => {
    const a = card()
    tracker.show(a, 'a')
    mock.timers.tick(600)
    tracker.show(a, 'a')
    mock.timers.tick(400)
    assert.deepEqual(seen, ['a'])
  })

  it('is timed on its own', () => {
    const [a, b] = [card(), card()]
    tracker.show(a, 'a')
    mock.timers.tick(500)
    tracker.show(b, 'b')
    mock.timers.tick(500)
    assert.deepEqual(seen, ['a'])
    tracker.hide(a)
    mock.timers.tick(500)
    assert.deepEqual(seen, ['a', 'b'])
  })
})

describe('a hidden tab', () => {
  it('shows nothing to anyone: what was on screen starts over when someone looks again', () => {
    tracker.show(card(), 'a')
    mock.timers.tick(900)
    tracker.pause()
    mock.timers.tick(60_000)
    assert.deepEqual(seen, [])
    tracker.resume()
    mock.timers.tick(999)
    assert.deepEqual(seen, [])
    mock.timers.tick(1)
    assert.deepEqual(seen, ['a'])
  })

  it('may get cards, or lose them, while nobody is looking', () => {
    const [a, b] = [card(), card()]
    tracker.pause()
    tracker.show(a, 'a')
    tracker.show(b, 'b')
    mock.timers.tick(5000)
    tracker.hide(a)
    tracker.resume()
    mock.timers.tick(1000)
    assert.deepEqual(seen, ['b'])
  })

  it('that was never hidden ignores "visible again": no second count', () => {
    tracker.show(card(), 'a')
    mock.timers.tick(500)
    tracker.resume()
    mock.timers.tick(500)
    tracker.resume()
    mock.timers.tick(5000)
    assert.deepEqual(seen, ['a'])
  })

  it('coming back reports what is still on screen again (it may be another day by now)', () => {
    tracker.show(card(), 'a')
    mock.timers.tick(1000)
    tracker.pause()
    tracker.resume()
    mock.timers.tick(1000)
    assert.deepEqual(seen, ['a', 'a'])
  })
})

it('forgetting everything stops every timer', () => {
  for (let i = 0; i < 20; i++) tracker.show(card(), `card${i}`)
  mock.timers.tick(500)
  tracker.clear()
  mock.timers.tick(5000)
  assert.deepEqual(seen, [])
})
