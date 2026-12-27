// 有些手机没有 queueMicrotask，用 Promise 顶上。
export const __micro = f => { Promise.resolve().then(f); };
