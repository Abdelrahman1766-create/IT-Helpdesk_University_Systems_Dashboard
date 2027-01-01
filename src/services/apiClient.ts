import { isPublicDemo } from '../config/publicDemo'

export const createApiClient = (blocked: boolean, transport: typeof fetch = fetch) =>
  (input: string, init?: RequestInit): Promise<Response> =>
    blocked ? Promise.reject(new Error('public_demo_api_disabled')) : transport(input, init)

export const requestApi = createApiClient(isPublicDemo)
