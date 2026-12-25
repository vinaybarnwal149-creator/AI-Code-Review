declare module 'eslint-plugin-security' {
  import type { Linter } from 'eslint';
  const plugin: {
    configs: {
      recommended: {
        rules: Linter.RulesRecord;
      };
    };
  };
  export default plugin;
}
