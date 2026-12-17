/** Debug logging that shows up in the Metro terminal during development and is silent in release builds. */
export const devLog = (...args: unknown[]): void => {
  if (__DEV__) console.log('[tt]', ...args);
};
