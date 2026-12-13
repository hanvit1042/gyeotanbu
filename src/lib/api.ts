let sessionTag = ''
export const setSessionTag = (tag: string) => { sessionTag=tag }
export const api = (path: string, init?: RequestInit) =>
  fetch(import.meta.env.BASE_URL + 'api/' + path.replace(/^\/+/, ''), {
    ...init, credentials:'same-origin', cache:'no-store', headers:{...init?.headers,
      'X-Care-Client':'family-workspace', ...(sessionTag ? {'X-Care-Session':sessionTag} : {})}
  })
