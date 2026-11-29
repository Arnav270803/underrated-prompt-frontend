/** The list of skills, its filter and its search: src/lib/skills.ts. */
import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { PROMPT_TYPES } from '../src/contract/catalog.ts'
import { idFromSlugParam } from '../src/lib/prompt-utils.ts'
import {
  countByType,
  firstLine,
  moreSkills,
  parseSkillFilter,
  searchSkills,
  type SkillFilter,
  skillPath,
  skillsAddress,
  skillsIn,
  withSkillFilter,
} from '../src/lib/skills.ts'
import { credit, skill } from './support/skills.ts'

const names = (skills: ReadonlyArray<{ name: string }>) => skills.map(({ name }) => name)
const parse = (search: string) => parseSkillFilter(new URLSearchParams(search))

const list = [
  skill({ name: 'logo-design', type: 'image', whatItDoes: 'Designs a logo.' }),
  skill({ name: 'bug-hunt', type: 'coding', whatItDoes: 'Finds the bug in your video player.', adminChoice: undefined }),
  skill({ name: 'video-cut', type: 'video', whatItDoes: 'Cuts a film.', language: 'Chinese', credit: credit({ authors: [{ name: 'zed' }] }) }),
  skill({ name: 'code-review', type: 'coding', whatItDoes: 'Reviews a branch.' }),
]

describe('its address', () => {
  it('ends with its ID, whatever its name is', () => {
    for (const name of ['logo-design', 'x', 'a-b-c-d']) {
      const one = skill({ name })
      assert.equal(skillPath(one), `/skills/${name}-${one.id}`)
      assert.equal(idFromSlugParam(skillPath(one).slice('/skills/'.length)), one.id)
    }
  })
})

describe('the filter, in the address', () => {
  it('is empty by default, and for anything unknown', () => {
    for (const search of ['', 'type=nope', 'type=all', 'choice=yes', 'type=choice', 'type=toString']) {
      assert.deepEqual(parse(search), { type: 'all', choice: false }, search)
    }
  })

  it('round-trips, every category with and without Admin choice', () => {
    for (const type of ['all', ...PROMPT_TYPES] as const)
      for (const choice of [false, true]) {
        const filter: SkillFilter = { type, choice }
        assert.deepEqual(parseSkillFilter(withSkillFilter(new URLSearchParams('type=fun&choice=1'), filter)), filter)
      }
  })

  it('leaves everything else in it alone', () => {
    assert.equal(withSkillFilter(new URLSearchParams('from=home&type=fun'), { type: 'all', choice: true }).toString(), 'from=home&choice=1')
  })

  it('links are short', () => {
    assert.equal(skillsAddress({}), '/skills')
    assert.equal(skillsAddress({ type: 'coding' }), '/skills?type=coding')
    assert.equal(skillsAddress({ type: 'coding', choice: true }), '/skills?type=coding&choice=1')
  })
})

describe('the list', () => {
  it('All has every skill, a category its own, in the order they came in', () => {
    assert.deepEqual(names(skillsIn(list, { type: 'all', choice: false })), names(list))
    assert.deepEqual(names(skillsIn(list, { type: 'coding', choice: false })), ['bug-hunt', 'code-review'])
    for (const type of PROMPT_TYPES) {
      assert.deepEqual(
        skillsIn(list, { type, choice: false }),
        list.filter((one) => one.type === type),
      )
    }
  })

  it('Admin choice goes together with a category', () => {
    assert.deepEqual(names(skillsIn(list, { type: 'all', choice: true })), ['logo-design', 'video-cut', 'code-review'])
    assert.deepEqual(names(skillsIn(list, { type: 'coding', choice: true })), ['code-review'])
  })

  it('counts every category, the empty ones too', () => {
    const counts = countByType(list)
    assert.deepEqual([counts.all, counts.coding, counts.image, counts.video, counts.fun], [4, 2, 1, 1, 0])
    assert.equal(Object.keys(counts).length, PROMPT_TYPES.length + 1)
    assert.equal(countByType(list, true).coding, 1)
    assert.equal(
      PROMPT_TYPES.reduce((sum, type) => sum + counts[type], 0),
      counts.all,
    )
  })
})

describe('the search', () => {
  it('finds a word in the name first, then in what it does, its kind, its author, its repository, its language', () => {
    assert.deepEqual(names(searchSkills(list, 'video')), ['video-cut', 'bug-hunt'])
    assert.deepEqual(names(searchSkills(list, 'CODING')), ['bug-hunt', 'code-review'])
    assert.deepEqual(names(searchSkills(list, 'zed')), ['video-cut'])
    assert.deepEqual(names(searchSkills(list, 'ann/things')), names(list))
    assert.deepEqual(names(searchSkills(list, 'chinese')), ['video-cut'])
  })

  it('wants every word', () => {
    assert.deepEqual(names(searchSkills(list, 'review branch')), ['code-review'])
    assert.deepEqual(searchSkills(list, 'review logo'), [])
  })

  it('keeps to the filter that is on', () => {
    assert.deepEqual(names(searchSkills(list, 'video', { type: 'coding', choice: false })), ['bug-hunt'])
    assert.deepEqual(names(searchSkills(list, 'video', { type: 'all', choice: true })), ['video-cut'])
  })

  it('nothing typed finds nothing', () => {
    for (const query of ['', '   ']) assert.deepEqual(searchSkills(list, query), [])
  })
})

describe('more skills', () => {
  it('are others, of its kind first', () => {
    assert.deepEqual(names(moreSkills(list[3]!, list, 3)), ['bug-hunt', 'logo-design', 'video-cut'])
    assert.deepEqual(names(moreSkills(list[0]!, list, 2)), ['bug-hunt', 'video-cut'])
    assert.deepEqual(moreSkills(list[0]!, [list[0]!], 3), [])
  })
})

describe('a command on a card', () => {
  it('is its first line, and says if there is more', () => {
    assert.deepEqual(firstLine('npx skills add a/b'), { line: 'npx skills add a/b', more: false })
    assert.deepEqual(firstLine('/plugin marketplace add a/b\n/plugin install b@b\n'), { line: '/plugin marketplace add a/b', more: true })
  })
})
