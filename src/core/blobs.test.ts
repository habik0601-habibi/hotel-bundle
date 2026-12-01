import 'fake-indexeddb/auto'
import { describe, expect, it } from 'vitest'
import { deleteImage, getImage, putImage } from './blobs'

describe('image store', () => {
  it('saves, reads back and deletes an image', async () => {
    const blob = new Blob(['hello'], { type: 'image/jpeg' })
    await putImage('id:bk_1', blob)
    const back = await getImage('id:bk_1')
    expect(back).not.toBeNull()
    expect(await back!.text()).toBe('hello')
    await deleteImage('id:bk_1')
    expect(await getImage('id:bk_1')).toBeNull()
  })

  it('returns null for unknown keys', async () => {
    expect(await getImage('nope')).toBeNull()
  })
})
