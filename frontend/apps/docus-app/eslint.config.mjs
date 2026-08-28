import nx from '@nx/eslint-plugin';
import baseConfig from '../../eslint.config.mjs';

export default [
  ...nx.configs['flat/angular'],
  ...nx.configs['flat/angular-template'],
  ...baseConfig,
  {
    files: ['**/*.ts'],
    rules: {
      '@angular-eslint/directive-selector': [
        'error',
        {
          type: 'attribute',
          prefix: 'docus',
          style: 'camelCase',
        },
      ],
      'no-restricted-imports': [
        'error',
        {
          paths: [
            {
              name: '@ionic/angular',
              message:
                'Import Ionic components from focused public subpaths such as @ionic/angular/ion-*; use /common, /provide, or /lazy where applicable.',
            },
          ],
        },
      ],
      '@angular-eslint/component-selector': [
        'error',
        {
          type: 'element',
          prefix: 'docus',
          style: 'kebab-case',
        },
      ],
      // Newly enabled by nx.configs['flat/angular'] on the Angular v22 / angular-eslint
      // v22 bump; was not enforced before the upgrade. The `nx migrate` codemod stamped
      // `changeDetection: ChangeDetectionStrategy.OnPush` onto every component to preserve
      // pre-v22 default behavior, which this rule then flags as "opting out of OnPush".
      // Converting to OnPush is a real perf improvement but needs per-component review
      // (verifying every input is immutable/signal/observable-driven) - out of scope for
      // a dependency bump.
      '@angular-eslint/prefer-on-push-component-change-detection': 'off',
    },
  },
  {
    files: ['**/*.html'],
    // Override or add rules here
    rules: {},
  },
];
