import { describe, expect, it, vi } from 'vitest'

vi.mock('../lib/supabase', () => ({ supabase: {} }))

const { MAX_CONTACTS, cleanContacts, emptyContact, missingOwnerEditFields, ownerEditDirty, ownerToolDraft } = await import('./owners')

describe('contacts', () => {
  it('trims fields and drops contacts with nothing filled in', () => {
    const contacts = [
      { name: ' Kari ', role: 'Forpakter', phone: '', email: '' },
      emptyContact(),
      { name: '', role: '', phone: '900 00 000', email: '' },
    ]
    expect(cleanContacts(contacts)).toEqual([
      { name: 'Kari', role: 'Forpakter', phone: '', email: '' },
      { name: '', role: '', phone: '900 00 000', email: '' },
    ])
  })

  it('keeps at most three', () => {
    const many = Array.from({ length: 5 }, (_, i) => ({ ...emptyContact(), name: `K${i}` }))
    expect(cleanContacts(many)).toHaveLength(MAX_CONTACTS)
    expect(MAX_CONTACTS).toBe(3)
  })
})

describe('the eiendom editor', () => {
  const ring = [[58.77, 5.85], [58.78, 5.85], [58.78, 5.86], [58.77, 5.85]]
  const owner = {
    id: '1', name: 'Haus', hubIds: ['3', '10'], color: '#111111', note: '', dyr: '', contacts: [],
    parcels: [{ id: '7', teig: 3, name: 'Heiane', latLngRings: [[ring]] }],
  }
  const open = (kind, id, patch) => ({ kind, id, draft: { ...ownerToolDraft(kind, owner, id), ...patch } })

  it('opens every tool with nothing unsaved', () => {
    ;[['owner-parcels', '1'], ['owner-contacts', '1'], ['owner', '1'], ['parcel', '7'], ['parcel', null]].forEach(([kind, id]) => {
      expect(ownerEditDirty(open(kind, id), owner)).toBe(false)
    })
  })

  it('opens a teig without its closing point, and numbers a new one after the highest', () => {
    expect(ownerToolDraft('parcel', owner, '7')).toMatchObject({ teig: 3, name: 'Heiane', points: ring.slice(0, 3), ownerId: '1', inOwnerId: '1' })
    expect(ownerToolDraft('parcel', owner)).toMatchObject({ teig: 4, points: [] })
    expect(ownerToolDraft('parcel', { ...owner, parcels: [] }).teig).toBe(1)
  })

  it('sees real changes, not blank contacts or turområder ticked off and on', () => {
    expect(ownerEditDirty(open('owner-contacts', '1', { contacts: [emptyContact(), emptyContact()] }), owner)).toBe(false)
    expect(ownerEditDirty(open('owner', '1', { hubIds: ['10', '3'] }), owner)).toBe(false)
    expect(ownerEditDirty(open('owner-contacts', '1', { contacts: [{ ...emptyContact(), name: 'Kari' }] }), owner)).toBe(true)
    expect(ownerEditDirty(open('parcel', '7', { ownerId: '2' }), owner)).toBe(true)
  })

  it('says what is missing', () => {
    expect(missingOwnerEditFields(open('owner-parcels', '1'))).toEqual([])
    expect(missingOwnerEditFields(open('owner', '1', { name: ' ' }))).toEqual(['navn'])
    expect(missingOwnerEditFields(open('parcel', null))).toEqual(['teiggrense (minst 3 punkter)'])
  })
})
