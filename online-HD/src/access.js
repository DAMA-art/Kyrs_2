import { DEFAULT_GRANTS } from './roles';
import { getAccess } from './api/security.api';

let cache = null;
let pending = null;

export function loadGrants() {
  if (cache) return Promise.resolve(cache);
  if (!pending) {
    pending = getAccess()
      .then((response) => {
        cache = response.data.data?.grants || DEFAULT_GRANTS;
        return cache;
      })
      .catch(() => {
        cache = DEFAULT_GRANTS;
        return cache;
      });
  }
  return pending;
}

export function clearGrants() {
  cache = null;
  pending = null;
}
