const networkGlobals = ['fetch', 'WebSocket', 'XMLHttpRequest', 'EventSource'];

/** A warm client must read its saved pool without starting a request, even if it catches that failure. */
export async function withoutNetwork<A>(run: () => Promise<A>): Promise<A> {
  const calls: string[] = [];
  const saved = networkGlobals.map((name) => ({ name, value: Reflect.get(globalThis, name) }));
  for (const name of networkGlobals) {
    Reflect.set(globalThis, name, () => {
      calls.push(name);
      throw new Error(`${name} ran during a warm render.`);
    });
  }
  try {
    const result = await run();
    if (calls.length) {
      throw new Error(`A warm screen made network calls: ${calls.join(', ')}.`);
    }
    return result;
  } finally {
    for (const { name, value } of saved) {
      Reflect.set(globalThis, name, value);
    }
  }
}
