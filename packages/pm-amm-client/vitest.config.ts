import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    // @anchor-lang/core is CommonJS; the pm-AMM SDK's ESM build imports `BN` from it by name,
    // which fails under Node's native ESM loader (documented pm-AMM gotcha). Letting Vitest
    // process these packages applies its CommonJS interop instead.
    server: { deps: { inline: ['@pm-amm/sdk', '@anchor-lang/core'] } },
  },
});
