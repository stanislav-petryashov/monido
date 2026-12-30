import { ownerOptions } from '../../src/domain/names'
import { ownerName } from '../../src/lib/ownerName'

it('offers the family itself as an owner once there are two members', () => {
  expect(ownerOptions(['Noa'])).toEqual(['Noa'])
  expect(ownerOptions(['Noa', 'Robin'])).toEqual(['Noa', 'Robin', 'Shared'])
  expect(ownerOptions(['Noa', 'Shared'])).toEqual(['Noa', 'Shared'])
})

it('names joint property in words and a person by their name', () => {
  expect(ownerName('Shared')).toBe('Joint')
  expect(ownerName('Noa')).toBe('Noa')
})
