import { describe, expect, it } from 'vitest'
import { consoleUrls, diagnoseGoogleError, extractGoogleCredentials, parseGoogleClientJson, projectNumberOf } from '@shared/sync/googleSetup'

const ID = '123456789012-abcdefghijklmnop0123456789abcd.apps.googleusercontent.com'

describe('Google setup helpers', () => {
  it('parses a downloaded Desktop app client file', () => {
    const json = JSON.stringify({ installed: { client_id: ID, project_id: 'my-personal-projects', client_secret: 'GOCSPX-abcdefghijklmnop', redirect_uris: ['http://localhost'] } })
    expect(parseGoogleClientJson(json)).toEqual({ clientId: ID, clientSecret: 'GOCSPX-abcdefghijklmnop', projectId: 'my-personal-projects' })
  })

  it('parses a Chrome extension client (no secret)', () => {
    const r = parseGoogleClientJson(JSON.stringify({ installed: { client_id: ID, project_id: 'p' } }))
    expect(r.clientSecret).toBeNull()
  })

  it('rejects files that are not client files', () => {
    expect(() => parseGoogleClientJson('nope')).toThrow(/not JSON/)
    expect(() => parseGoogleClientJson('{"type":"service_account"}')).toThrow(/No OAuth client id/)
  })

  it('finds id and secret in pasted text', () => {
    expect(extractGoogleCredentials(`Client ID ${ID}\nClient secret GOCSPX-1234567890abcdef`)).toEqual({ clientId: ID, clientSecret: 'GOCSPX-1234567890abcdef' })
    expect(extractGoogleCredentials('hello')).toEqual({})
  })

  it('derives the project number and deep links', () => {
    expect(projectNumberOf(ID)).toBe('123456789012')
    expect(consoleUrls('my-proj').driveApi).toBe('https://console.cloud.google.com/apis/library/drive.googleapis.com?project=my-proj')
  })

  it('explains common Google errors with a fix link', () => {
    expect(diagnoseGoogleError('Google Drive 403: Google Drive API has not been used in project 123 before or it is disabled', 'p')?.fix?.url).toContain('drive.googleapis.com')
    expect(diagnoseGoogleError('Google sign-in failed: access_denied', 'p')?.fix?.url).toContain('/auth/audience')
    expect(diagnoseGoogleError('Google token error: invalid_client Unauthorized', 'p')?.title).toMatch(/recognise/)
    expect(diagnoseGoogleError(null, 'p')).toBeNull()
  })
})
