/** 游客库和账号库分开保存。偏好（静音、音量、滑动、搜索历史）留在 hghub_app_v1，不进账号档。 */

export type Library = {
  likes: number[];
  favs: number[];
  follows: number[];
  history: { id: number; ep: number; t: number; dur: number; at: number }[];
};

type Box = { guest: Library | null; active: string | null; accounts: Record<string, Library> };

const KEY = "hghub_account_boundary_v1";

export function accountKey(origin: string, userId: number) {
  return `${origin}\n${userId}`;
}

function empty(): Library {
  return { likes: [], favs: [], follows: [], history: [] };
}

function loadBox(): Box {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || "{}") as Partial<Box>;
    return {
      guest: raw.guest ?? null,
      active: typeof raw.active === "string" ? raw.active : null,
      accounts: raw.accounts && typeof raw.accounts === "object" ? raw.accounts : {},
    };
  } catch {
    return { guest: null, active: null, accounts: {} };
  }
}

function saveBox(box: Box) {
  localStorage.setItem(KEY, JSON.stringify(box));
}

export function libraryOf(source: Library): Library {
  return {
    likes: [...source.likes],
    favs: [...source.favs],
    follows: [...source.follows],
    history: source.history.map((row) => ({ ...row })),
  };
}

/** 进入账号。第一次登录把当前本地库冻结为游客库，账号档从这份副本开始，避免把别的账号写进游客档。 */
export function enterAccount(current: Library, key: string): Library {
  const box = loadBox();
  if (box.active === key) return current;
  if (box.active) box.accounts[box.active] = libraryOf(current);
  else if (!box.guest) box.guest = libraryOf(current);
  box.active = key;
  const next = box.accounts[key] ? libraryOf(box.accounts[key]) : libraryOf(box.guest ?? current);
  box.accounts[key] = libraryOf(next);
  saveBox(box);
  return next;
}

/** 退出时把当前库写回该账号，再恢复登录前的游客库。 */
export function leaveAccount(current: Library): Library {
  const box = loadBox();
  if (box.active) box.accounts[box.active] = libraryOf(current);
  box.active = null;
  saveBox(box);
  return box.guest ? libraryOf(box.guest) : current;
}

export function rememberAccount(current: Library, key: string) {
  const box = loadBox();
  if (box.active !== key) return;
  box.accounts[key] = libraryOf(current);
  saveBox(box);
}

export function activeAccount() {
  return loadBox().active;
}

export { empty };
